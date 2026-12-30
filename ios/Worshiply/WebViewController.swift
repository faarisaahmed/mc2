import SafariServices
import UIKit
import UserNotifications
import WebKit

/// Shows the Worshiply site full screen. The site's service worker (sw.js) keeps a copy on the phone, so pages
/// open without a connection after the first visit. What the phone adds is in Bridge.swift and bridge.js.
final class WebViewController: UIViewController {
    static let home: URL = {
        #if DEBUG
        // For trying local changes: set WORSHIPLY_URL to http://localhost:8000/ in the scheme.
        if let s = ProcessInfo.processInfo.environment["WORSHIPLY_URL"], let u = URL(string: s) { return u }
        #endif
        return URL(string: "https://worshiply.pages.dev/")!
    }()

    private(set) var webView: WKWebView!
    private lazy var bridge = Bridge(owner: self)
    private let cover = CoverView()
    private var firstPage = ""
    private var started = false
    private var failed = false

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = Brand.deep

        let config = WKWebViewConfiguration()
        // Needed for service workers (offline pages) in an app. Only the domains listed under
        // WKAppBoundDomains in Info.plist can open in this view.
        config.limitsNavigationsToAppBoundDomains = Self.home.scheme == "https"
        config.userContentController.addScriptMessageHandler(bridge, contentWorld: .page, name: "worshiply")
        webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.isOpaque = false
        webView.backgroundColor = Brand.page
        #if DEBUG
        if #available(iOS 16.4, *) { webView.isInspectable = true }
        #endif

        cover.retry = { [weak self] in self?.start() }
        for v in [webView!, cover] { v.translatesAutoresizingMaskIntoConstraints = false; view.addSubview(v) }
        NSLayoutConstraint.activate([
            webView.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            webView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            cover.topAnchor.constraint(equalTo: view.topAnchor),
            cover.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            cover.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            cover.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        ])
        // The page asks "are notifications allowed?" as it loads, so the answer has to be there first.
        refreshPermission { [weak self] in self?.start() }
    }

    private func start() {
        started = true; failed = false
        cover.showLoading()
        webView.load(URLRequest(url: address(of: firstPage)))
    }
    private func address(of page: String) -> URL { URL(string: page, relativeTo: Self.home)?.absoluteURL ?? Self.home }

    /// Opens one of the site's pages, e.g. "qibla.html".
    func open(page: String) {
        guard page.range(of: "^[a-z]+\\.html$", options: .regularExpression) != nil else { return }
        guard started, !failed else { firstPage = page; return }
        webView.load(URLRequest(url: address(of: page)))
    }

    func becameActive() {
        guard started else { return }
        if failed { start() }   // maybe the connection is back
        refreshPermission { [weak self] in
            guard let self else { return }
            self.webView.evaluateJavaScript("window.WorshiplyApp && (WorshiplyApp.permission = '\(self.permission)')")
        }
    }

    func pageReady() { cover.hide() }

    // MARK: Notification permission, as the page's Notification.permission

    private var permission = "default"
    func refreshPermission(then done: @escaping () -> Void) {
        UNUserNotificationCenter.current().getNotificationSettings { s in
            DispatchQueue.main.async {
                switch s.authorizationStatus {
                case .notDetermined: self.permission = "default"
                case .denied: self.permission = "denied"
                default: self.permission = "granted"
                }
                self.installScript()
                done()
            }
        }
    }
    private func installScript() {
        guard let file = Bundle.main.url(forResource: "bridge", withExtension: "js"), let js = try? String(contentsOf: file, encoding: .utf8) else { return }
        let c = webView.configuration.userContentController
        c.removeAllUserScripts()
        c.addUserScript(WKUserScript(source: js.replacingOccurrences(of: "__PERMISSION__", with: permission), injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    // MARK: Links that leave the site

    func openOutside(_ url: URL) {
        guard let scheme = url.scheme?.lowercased(), scheme == "http" || scheme == "https" else {
            if ["mailto", "tel", "sms", "maps"].contains(url.scheme?.lowercased() ?? "") { UIApplication.shared.open(url) }
            return
        }
        // The matching app if it's on the phone (WhatsApp, Google Maps, YouTube), otherwise a page over Worshiply.
        UIApplication.shared.open(url, options: [.universalLinksOnly: true]) { opened in
            if !opened { self.present(SFSafariViewController(url: url), animated: true) }
        }
    }
}

extension WebViewController: WKNavigationDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, action.targetFrame?.isMainFrame != false else { return decisionHandler(.allow) }
        if url.host == Self.home.host || url.scheme == "about" { return decisionHandler(.allow) }
        decisionHandler(.cancel)
        openOutside(url)
    }
    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) { bridge.pageChanged() }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { pageReady() }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        let e = error as NSError
        // Not failures: a newer page load replaced this one, or the link opened somewhere else.
        if (e.domain == NSURLErrorDomain && e.code == NSURLErrorCancelled) || (e.domain == "WebKitErrorDomain" && e.code == 102) { return }
        failed = true
        cover.showOffline()
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }
}

extension WebViewController: WKUIDelegate {
    // Links that open a new tab in a browser.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url {
            if url.host == Self.home.host { webView.load(action.request) } else { openOutside(url) }
        }
        return nil
    }
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        ask(message, [UIAlertAction(title: "OK", style: .default) { _ in completionHandler() }]) { completionHandler() }
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        ask(message, [UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) },
                      UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) }]) { completionHandler(false) }
    }
    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        let a = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
        a.addTextField { $0.text = defaultText }
        a.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(nil) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { [weak a] _ in completionHandler(a?.textFields?.first?.text) })
        guard presentedViewController == nil else { return completionHandler(nil) }
        present(a, animated: true)
    }
    // WebKit stops the app if a question is never answered, so answer it when something else is already on screen.
    private func ask(_ message: String, _ actions: [UIAlertAction], ifBusy: () -> Void) {
        guard presentedViewController == nil else { return ifBusy() }
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        actions.forEach(a.addAction)
        present(a, animated: true)
    }
}

/// The green screen while the first page loads, and the message when there's no connection.
final class CoverView: UIView {
    var retry: () -> Void = {}
    private let spinner = UIActivityIndicatorView(style: .medium)
    private let title = UILabel(), text = UILabel(), button = UIButton(type: .system), message = UIStackView()

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = Brand.deep
        let logo = UIImageView(image: UIImage(named: "LaunchLogo"))
        spinner.color = .white
        title.text = "You're not connected"; title.font = .preferredFont(forTextStyle: .title2)
        text.text = "Worshiply needs the internet the first time you open it. After that, prayer times and Qibla work without it."
        text.font = .preferredFont(forTextStyle: .body)
        for l in [title, text] { l.textColor = .white; l.textAlignment = .center; l.numberOfLines = 0; l.adjustsFontForContentSizeCategory = true }
        var c = UIButton.Configuration.filled()
        c.title = "Try again"; c.cornerStyle = .capsule; c.buttonSize = .large
        c.baseBackgroundColor = Brand.gold; c.baseForegroundColor = Brand.deep
        button.configuration = c
        button.addAction(UIAction { [weak self] _ in self?.retry() }, for: .touchUpInside)
        message.axis = .vertical; message.spacing = 16; message.alignment = .center
        [title, text, button].forEach(message.addArrangedSubview)
        for v in [logo, spinner, message] { v.translatesAutoresizingMaskIntoConstraints = false; addSubview(v) }
        NSLayoutConstraint.activate([
            logo.centerXAnchor.constraint(equalTo: centerXAnchor), logo.centerYAnchor.constraint(equalTo: centerYAnchor),
            spinner.centerXAnchor.constraint(equalTo: centerXAnchor), spinner.topAnchor.constraint(equalTo: logo.bottomAnchor, constant: 28),
            message.topAnchor.constraint(equalTo: logo.bottomAnchor, constant: 28),
            message.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 32), message.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -32)
        ])
        showLoading()
    }
    required init?(coder: NSCoder) { fatalError("not used") }

    func showLoading() { isHidden = false; alpha = 1; message.isHidden = true; spinner.startAnimating() }
    func showOffline() { isHidden = false; alpha = 1; message.isHidden = false; spinner.stopAnimating(); UIAccessibility.post(notification: .screenChanged, argument: title) }
    func hide() {
        guard !isHidden, message.isHidden else { return }
        UIView.animate(withDuration: UIAccessibility.isReduceMotionEnabled ? 0 : 0.2, animations: { self.alpha = 0 }) { _ in self.isHidden = self.alpha == 0; self.spinner.stopAnimating() }
    }
}
