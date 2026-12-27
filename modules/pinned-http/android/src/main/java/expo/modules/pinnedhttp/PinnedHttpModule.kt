package expo.modules.pinnedhttp

import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.InputStreamReader
import java.net.URL
import java.security.MessageDigest
import java.security.cert.CertificateException
import java.security.cert.X509Certificate
import java.util.concurrent.ConcurrentHashMap
import javax.net.ssl.HostnameVerifier
import javax.net.ssl.HttpsURLConnection
import javax.net.ssl.SSLContext
import javax.net.ssl.X509TrustManager
import kotlin.concurrent.thread

/** The server's certificate was not the pinned one: someone else answered. */
class PinMismatch : CertificateException("The server did not show the pinned certificate.")

/**
 * Trusts one certificate and no other: the one whose SHA-256 is [pin], in hex.
 * No authority is asked, since none signs a certificate for a private address.
 */
class Pinned(pin: String) : X509TrustManager {
  private val want: ByteArray = pin.lowercase().chunked(2).map { it.toInt(16).toByte() }.toByteArray()

  init {
    require(want.size == 32) { "A pin is a SHA-256: 64 hex digits." }
  }

  override fun checkServerTrusted(chain: Array<out X509Certificate>?, authType: String?) {
    val shown = chain?.firstOrNull() ?: throw PinMismatch()
    val got = MessageDigest.getInstance("SHA-256").digest(shown.encoded)
    if (!MessageDigest.isEqual(got, want)) throw PinMismatch()
  }

  override fun checkClientTrusted(chain: Array<out X509Certificate>?, authType: String?) = throw CertificateException("No client is trusted here.")

  override fun getAcceptedIssuers(): Array<X509Certificate> = emptyArray()
}

/**
 * A POST over HTTPS to a server held to one certificate. The answer's status
 * and headers resolve the call; its body follows as `onChunk` events and ends
 * with `onEnd`, so a stream of events can be read as it comes.
 */
class PinnedHttpModule : Module() {
  private val calls = ConcurrentHashMap<String, HttpsURLConnection>()

  override fun definition() = ModuleDefinition {
    Name("PinnedHttp")

    Events("onChunk", "onEnd")

    AsyncFunction("request") { id: String, url: String, headers: Map<String, String>, body: String, pin: String, promise: Promise ->
      thread(name = "pinned-http") { run(id, url, headers, body, pin, promise) }
    }

    Function("cancel") { id: String ->
      calls.remove(id)?.disconnect()
    }

    OnDestroy {
      calls.values.forEach { it.disconnect() }
      calls.clear()
    }
  }

  private fun run(id: String, url: String, headers: Map<String, String>, body: String, pin: String, promise: Promise) {
    var answered = false
    try {
      val target = URL(url)
      require(target.protocol == "https") { "Only https is asked." }
      val tls = SSLContext.getInstance("TLS")
      tls.init(null, arrayOf(Pinned(pin)), null)
      val connection = target.openConnection() as HttpsURLConnection
      connection.sslSocketFactory = tls.socketFactory
      // The pin says which server this is; its certificate carries no name worth checking.
      connection.hostnameVerifier = HostnameVerifier { _, _ -> true }
      connection.requestMethod = "POST"
      connection.doOutput = true
      connection.instanceFollowRedirects = false
      connection.useCaches = false
      connection.connectTimeout = 10_000
      // The server beats every 20 seconds; this long with nothing and the stream is dead.
      connection.readTimeout = 45_000
      for ((name, value) in headers) connection.setRequestProperty(name, value)
      calls[id] = connection
      connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }

      val status = connection.responseCode
      val answer = mutableMapOf<String, String>()
      for ((name, values) in connection.headerFields) if (name != null) answer[name.lowercase()] = values.joinToString("\n")
      answered = true
      promise.resolve(mapOf("status" to status, "headers" to answer))

      val stream = if (status >= 400) connection.errorStream else connection.inputStream
      stream?.let {
        InputStreamReader(it, Charsets.UTF_8).use { reader ->
          val buffer = CharArray(8192)
          while (true) {
            val read = reader.read(buffer)
            if (read < 0) break
            if (read > 0) sendEvent("onChunk", mapOf("id" to id, "text" to String(buffer, 0, read)))
          }
        }
      }
      sendEvent("onEnd", mapOf("id" to id))
    } catch (error: Exception) {
      val mismatch = generateSequence<Throwable>(error) { it.cause }.any { it is PinMismatch }
      val why = if (mismatch) "pin" else (error.message ?: "failed")
      if (!answered) promise.reject(if (mismatch) "ERR_PIN_MISMATCH" else "ERR_PINNED_HTTP", why, error)
      else sendEvent("onEnd", mapOf("id" to id, "error" to why))
    } finally {
      calls.remove(id)?.disconnect()
    }
  }
}
