Pod::Spec.new do |s|
  s.name           = 'PinnedHttp'
  s.version        = '0.1.0'
  s.summary        = 'HTTPS to a server held to one certificate'
  s.description    = 'A POST over HTTPS to a server whose certificate must match a pinned SHA-256.'
  s.license        = 'UNLICENSED'
  s.author         = 'CommandSlate'
  s.homepage       = 'https://github.com/commandslate/CommandSlateMobile'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/commandslate/CommandSlateMobile.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
