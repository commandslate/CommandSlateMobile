import CryptoKit
import ExpoModulesCore
import Foundation

/// One POST over HTTPS to a server held to one certificate: the one whose
/// SHA-256 is `pin`. No authority is asked, since none signs a certificate
/// for a private address.
private final class PinnedCall: NSObject, URLSessionDataDelegate {
  let id: String
  private let pin: Data
  private let promise: Promise
  private weak var module: PinnedHttpModule?
  private var answered = false
  private var mismatch = false
  // Bytes of a character cut in two by a chunk's edge, kept for the next.
  private var held = Data()
  var task: URLSessionDataTask?

  init(id: String, pin: Data, promise: Promise, module: PinnedHttpModule) {
    self.id = id
    self.pin = pin
    self.promise = promise
    self.module = module
  }

  func urlSession(_ session: URLSession, didReceive challenge: URLAuthenticationChallenge, completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
    guard challenge.protectionSpace.authenticationMethod == NSURLAuthenticationMethodServerTrust,
      let trust = challenge.protectionSpace.serverTrust,
      let chain = SecTrustCopyCertificateChain(trust) as? [SecCertificate],
      let shown = chain.first
    else {
      mismatch = true
      return completionHandler(.cancelAuthenticationChallenge, nil)
    }
    let got = Data(SHA256.hash(data: SecCertificateCopyData(shown) as Data))
    // Both are 32 bytes; every one is compared, whichever differs.
    var differs: UInt8 = got.count == pin.count ? 0 : 1
    for (a, b) in zip(got, pin) { differs |= a ^ b }
    if differs == 0 {
      completionHandler(.useCredential, URLCredential(trust: trust))
    } else {
      mismatch = true
      completionHandler(.cancelAuthenticationChallenge, nil)
    }
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
    completionHandler(nil)
  }

  func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive response: URLResponse, completionHandler: @escaping (URLSession.ResponseDisposition) -> Void) {
    let http = response as? HTTPURLResponse
    var headers: [String: String] = [:]
    for (name, value) in http?.allHeaderFields ?? [:] {
      headers[String(describing: name).lowercased()] = String(describing: value)
    }
    answered = true
    promise.resolve(["status": http?.statusCode ?? 0, "headers": headers])
    completionHandler(.allow)
  }

  func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive data: Data) {
    held.append(data)
    // The longest run from the start that is whole characters.
    var end = held.count
    while end > 0, end > held.count - 4, String(data: held.prefix(end), encoding: .utf8) == nil { end -= 1 }
    guard end > 0, let text = String(data: held.prefix(end), encoding: .utf8) else { return }
    held.removeFirst(end)
    module?.sendEvent("onChunk", ["id": id, "text": text])
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
    let why: String? = mismatch ? "pin" : error?.localizedDescription
    if !answered {
      promise.reject(mismatch ? "ERR_PIN_MISMATCH" : "ERR_PINNED_HTTP", why ?? "failed")
    } else if let why {
      module?.sendEvent("onEnd", ["id": id, "error": why])
    } else {
      module?.sendEvent("onEnd", ["id": id])
    }
    module?.finished(id)
    session.finishTasksAndInvalidate()
  }
}

public class PinnedHttpModule: Module {
  private var calls: [String: PinnedCall] = [:]
  private let lock = NSLock()

  public func definition() -> ModuleDefinition {
    Name("PinnedHttp")

    Events("onChunk", "onEnd")

    AsyncFunction("request") { (id: String, url: String, headers: [String: String], body: String, pin: String, promise: Promise) in
      guard let target = URL(string: url), target.scheme == "https", let want = Data(hex: pin), want.count == 32 else {
        promise.reject("ERR_PINNED_HTTP", "Only https, to a pinned certificate, is asked.")
        return
      }
      var request = URLRequest(url: target)
      request.httpMethod = "POST"
      request.httpBody = body.data(using: .utf8)
      request.httpShouldHandleCookies = false
      request.cachePolicy = .reloadIgnoringLocalAndRemoteCacheData
      for (name, value) in headers { request.setValue(value, forHTTPHeaderField: name) }

      let config = URLSessionConfiguration.ephemeral
      config.httpCookieStorage = nil
      config.urlCache = nil
      // The server beats every 20 seconds; this long with nothing and the stream is dead.
      config.timeoutIntervalForRequest = 45
      config.timeoutIntervalForResource = 60 * 60 * 24

      let call = PinnedCall(id: id, pin: want, promise: promise, module: self)
      let session = URLSession(configuration: config, delegate: call, delegateQueue: nil)
      call.task = session.dataTask(with: request)
      self.lock.lock()
      self.calls[id] = call
      self.lock.unlock()
      call.task?.resume()
    }

    Function("cancel") { (id: String) in
      self.lock.lock()
      let call = self.calls.removeValue(forKey: id)
      self.lock.unlock()
      call?.task?.cancel()
    }
  }

  fileprivate func finished(_ id: String) {
    lock.lock()
    calls.removeValue(forKey: id)
    lock.unlock()
  }
}

private extension Data {
  /// The bytes [hex] writes out; nil unless it is pairs of hex digits.
  init?(hex: String) {
    let digits = Array(hex.utf8)
    guard digits.count % 2 == 0 else { return nil }
    var bytes = [UInt8]()
    bytes.reserveCapacity(digits.count / 2)
    for at in stride(from: 0, to: digits.count, by: 2) {
      guard let byte = UInt8(String(decoding: digits[at..<at + 2], as: UTF8.self), radix: 16) else { return nil }
      bytes.append(byte)
    }
    self.init(bytes)
  }
}
