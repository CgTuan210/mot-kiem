import UIKit
import WebKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        let root = CAPBridgeViewController()
        window?.rootViewController = root
        window?.makeKeyAndVisible()

        if let url = connectionOptions.urlContexts.first?.url, url.scheme?.lowercased() == "motkiem",
           let jsUrl = jsStringLiteral(url.absoluteString) {
            root.loadViewIfNeeded()
            let script = WKUserScript(
                source: "window.__motkiemDeepLink = \(jsUrl);",
                injectionTime: .atDocumentStart,
                forMainFrameOnly: true
            )
            root.bridge?.webView?.configuration.userContentController.addUserScript(script)
        }

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        if let url = URLContexts.first?.url, url.scheme?.lowercased() == "motkiem" {
            forwardDeepLink(url)
        }
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }

    private func forwardDeepLink(_ url: URL) {
        guard let jsUrl = jsStringLiteral(url.absoluteString),
              let webView = (window?.rootViewController as? CAPBridgeViewController)?.bridge?.webView else {
            return
        }
        let js = "window.__motkiemDeepLink = \(jsUrl); window.dispatchEvent(new CustomEvent('motkiem:deeplink', { detail: \(jsUrl) }));"
        DispatchQueue.main.async {
            webView.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    private func jsStringLiteral(_ value: String) -> String? {
        guard let data = try? JSONSerialization.data(withJSONObject: [value]),
              let arrayJson = String(data: data, encoding: .utf8),
              arrayJson.count >= 2 else {
            return nil
        }
        return String(arrayJson.dropFirst().dropLast())
    }
}
