import CoreLocation
import EventKit
import EventKitUI
import UIKit
import UserNotifications
import WebKit
import WidgetKit

/// Answers the page's requests for things only the phone can do. The page side is bridge.js.
final class Bridge: NSObject, WKScriptMessageHandlerWithReply {
    typealias Reply = (Any?, String?) -> Void
    private unowned let owner: WebViewController
    private let location = CLLocationManager()
    private var waitingForPlace: [Reply] = []
    private var compassWanted = false
    private let events = EKEventStore()
    private var calendarReply: Reply?

    init(owner: WebViewController) {
        self.owner = owner
        super.init()
        location.delegate = self
        location.desiredAccuracy = kCLLocationAccuracyHundredMeters
        location.headingFilter = 1
    }

    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage, replyHandler reply: @escaping Reply) {
        // Only Worshiply's own pages may ask.
        guard message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.host == WebViewController.home.host,
              let body = message.body as? [String: Any], let name = body["name"] as? String else { return reply(nil, "not allowed") }
        let data = body["data"] as? [String: Any] ?? [:]
        switch name {
        case "ready": owner.pageReady(); reply(true, nil)
        case "prayers": savePrayers(data); reply(true, nil)
        case "allow-notifications": allowNotifications(reply)
        case "notify":
            Reminders.show(title: data["title"] as? String ?? "Worshiply", body: data["body"] as? String ?? "", tag: data["tag"] as? String ?? "worshiply")
            reply(true, nil)
        case "place": findPlace(reply)
        case "compass": startCompass(); reply(CLLocationManager.headingAvailable(), nil)
        case "calendar": addToCalendar(data["events"] as? [[String: Any]] ?? [], reply)
        case "file": shareFile(data, reply)
        case "print": printPage(); reply(true, nil)
        case "buzz": UINotificationFeedbackGenerator().notificationOccurred(.success); reply(true, nil)
        default: reply(nil, "unknown request")
        }
    }

    func pageChanged() {
        compassWanted = false
        location.stopUpdatingHeading()
        UIApplication.shared.isIdleTimerDisabled = false
    }

    // MARK: Prayer times and reminders

    private func savePrayers(_ data: [String: Any]) {
        guard let raw = try? JSONSerialization.data(withJSONObject: data), let new = try? JSONDecoder().decode(PrayerData.self, from: raw), new != PrayerData.load() else { return }
        new.save()
        Reminders.reschedule()
        WidgetCenter.shared.reloadAllTimelines()
    }

    private func allowNotifications(_ reply: @escaping Reply) {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { ok, _ in
            self.owner.refreshPermission { reply(ok ? "granted" : "denied", nil) }
        }
    }

    // MARK: Calendar

    private func addToCalendar(_ list: [[String: Any]], _ reply: @escaping Reply) {
        guard !list.isEmpty, owner.presentedViewController == nil else { return reply("cancelled", nil) }
        let go: (Bool, Error?) -> Void = { ok, _ in
            DispatchQueue.main.async {
                guard ok else { return reply("denied", nil) }
                list.count == 1 ? self.edit(self.event(list[0]), reply) : self.addAll(list, reply)
            }
        }
        // From iOS 17 the "new event" screen needs no permission, and adding needs only "add events".
        if #available(iOS 17, *) {
            if list.count == 1 { go(true, nil) } else { events.requestWriteOnlyAccessToEvents(completion: go) }
        } else { events.requestAccess(to: .event, completion: go) }
    }
    private func event(_ e: [String: Any]) -> EKEvent {
        let ev = EKEvent(eventStore: events)
        ev.title = e["title"] as? String
        ev.location = e["place"] as? String
        ev.notes = e["notes"] as? String
        ev.startDate = Date(timeIntervalSince1970: e["start"] as? Double ?? 0)
        ev.endDate = Date(timeIntervalSince1970: e["end"] as? Double ?? 0)
        return ev
    }
    private func edit(_ ev: EKEvent, _ reply: @escaping Reply) {
        let c = EKEventEditViewController()
        c.eventStore = events; c.event = ev; c.editViewDelegate = self
        c.isModalInPresentation = true   // closed only with Cancel or Add, so the page always gets an answer
        calendarReply = reply
        owner.present(c, animated: true)
    }
    private func addAll(_ list: [[String: Any]], _ reply: @escaping Reply) {
        let a = UIAlertController(title: "Add \(list.count) things to your calendar?", message: nil, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in reply("cancelled", nil) })
        a.addAction(UIAlertAction(title: "Add", style: .default) { _ in
            do {
                for e in list {
                    let ev = self.event(e)
                    ev.calendar = self.events.defaultCalendarForNewEvents
                    try self.events.save(ev, span: .thisEvent, commit: false)
                }
                try self.events.commit()
                reply("saved", nil)
            } catch { self.events.reset(); reply("failed", nil) }
        })
        owner.present(a, animated: true)
    }

    // MARK: Files and printing

    private func shareFile(_ data: [String: Any], _ reply: @escaping Reply) {
        let name = (data["name"] as? String ?? "worshiply.txt").replacingOccurrences(of: "/", with: "-")
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
        guard owner.presentedViewController == nil, let text = data["text"] as? String, (try? text.write(to: url, atomically: true, encoding: .utf8)) != nil else { return reply(false, nil) }
        let share = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        share.completionWithItemsHandler = { _, done, _, _ in try? FileManager.default.removeItem(at: url); reply(done, nil) }
        owner.present(share, animated: true)
    }
    private func printPage() {
        let p = UIPrintInteractionController.shared, info = UIPrintInfo.printInfo()
        info.jobName = owner.webView.title ?? "Worshiply"; info.outputType = .general
        p.printInfo = info
        p.printFormatter = owner.webView.viewPrintFormatter()
        p.present(animated: true)
    }
}

extension Bridge: EKEventEditViewDelegate {
    func eventEditViewController(_ controller: EKEventEditViewController, didCompleteWith action: EKEventEditViewAction) {
        controller.dismiss(animated: true)
        calendarReply?(action == .saved ? "saved" : "cancelled", nil)
        calendarReply = nil
    }
}

// MARK: Location and compass

extension Bridge: CLLocationManagerDelegate {
    private var allowed: Bool { [.authorizedWhenInUse, .authorizedAlways].contains(location.authorizationStatus) }

    private func findPlace(_ reply: @escaping Reply) {
        waitingForPlace.append(reply)
        if location.authorizationStatus == .notDetermined { location.requestWhenInUseAuthorization() }
        else if allowed { location.requestLocation() }
        else { answerPlace(["error": 1]) }
    }
    private func answerPlace(_ value: [String: Any]) {
        let list = waitingForPlace; waitingForPlace = []
        list.forEach { $0(value, nil) }
    }
    /// True north needs the location; without it the compass still works from magnetic north.
    private func startCompass() {
        compassWanted = true
        if location.authorizationStatus == .notDetermined { location.requestWhenInUseAuthorization() } else { location.startUpdatingHeading() }
        if allowed { location.requestLocation() }
        UIApplication.shared.isIdleTimerDisabled = true
    }

    func locationManagerDidChangeAuthorization(_ m: CLLocationManager) {
        guard m.authorizationStatus != .notDetermined else { return }
        if compassWanted { startCompass() }
        if !waitingForPlace.isEmpty { allowed ? m.requestLocation() : answerPlace(["error": 1]) }
    }
    func locationManager(_ m: CLLocationManager, didUpdateLocations list: [CLLocation]) {
        guard let c = list.last?.coordinate else { return }
        answerPlace(["lat": c.latitude, "lng": c.longitude, "accuracy": list.last?.horizontalAccuracy ?? 0])
    }
    func locationManager(_ m: CLLocationManager, didFailWithError error: Error) {
        answerPlace(["error": (error as? CLError)?.code == .denied ? 1 : 2])
    }
    func locationManager(_ m: CLLocationManager, didUpdateHeading h: CLHeading) {
        guard h.headingAccuracy >= 0 else { return }
        let deg = h.trueHeading >= 0 ? h.trueHeading : h.magneticHeading
        owner.webView.evaluateJavaScript("window.WorshiplyApp && WorshiplyApp.heading(\(deg))")
    }
    func locationManagerShouldDisplayHeadingCalibration(_ m: CLLocationManager) -> Bool { compassWanted }
}
