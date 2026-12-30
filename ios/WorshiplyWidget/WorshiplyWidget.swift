import SwiftUI
import WidgetKit

struct Entry: TimelineEntry { let date: Date; let data: PrayerData? }

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Entry { Entry(date: Date(), data: .sample) }
    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
        completion(Entry(date: Date(), data: PrayerData.load() ?? (context.isPreview ? .sample : nil)))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        let now = Date(), data = PrayerData.load()
        // A new picture at each prayer and at midnight, for the next two days.
        var dates = [now] + (data?.upcoming(after: now).prefix(10).map(\.date) ?? [])
        for d in 1...2 { if let day = Calendar.current.date(byAdding: .day, value: d, to: now) { dates.append(Calendar.current.startOfDay(for: day)) } }
        completion(Timeline(entries: dates.sorted().map { Entry(date: $0, data: data) }, policy: .after(now.addingTimeInterval(24 * 3600))))
    }
}

extension PrayerData {
    /// Example times for the widget gallery only.
    static var sample: PrayerData {
        let start = Calendar.current.startOfDay(for: Date())
        let days = (0...1).map { d -> Day in
            let day = Calendar.current.date(byAdding: .day, value: d, to: start)!
            let c = Calendar.current.dateComponents([.year, .month, .day], from: day)
            return Day(date: String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!), times: [359, 441, 722, 902, 1002, 1083].map { day.timeIntervalSince1970 + $0 * 60 })
        }
        return PrayerData(place: "Your city", clock24: false, reminders: .init(on: false, prayers: [], before: 0), days: days)
    }
}

struct PrayerView: View {
    let entry: Entry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        if let data = entry.data, let next = data.upcoming(after: entry.date).first {
            switch family {
            case .accessoryInline: Text("\(next.prayer.name) \(data.clock(next.date))")
            case .accessoryCircular:
                VStack(spacing: 0) {
                    Text(next.prayer.name).font(.system(size: 12, weight: .semibold))
                    Text(shortClock(data, next.date)).font(.system(size: 17, weight: .bold))
                }.minimumScaleFactor(0.6).lineLimit(1)
            case .accessoryRectangular:
                VStack(alignment: .leading, spacing: 1) {
                    Text("Next prayer").font(.caption2)
                    Text("\(next.prayer.name) \(data.clock(next.date))").font(.headline)
                    Text("in \(Text(next.date, style: .relative))").font(.caption2)
                }.frame(maxWidth: .infinity, alignment: .leading).lineLimit(1).minimumScaleFactor(0.7)
            case .systemMedium: medium(data, next)
            default: small(data, next)
            }
        } else {
            Text("Open Worshiply to see prayer times").font(family == .systemSmall || family == .systemMedium ? .headline : .caption).multilineTextAlignment(.center)
        }
    }

    private func small(_ data: PrayerData, _ next: PrayerData.Moment) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(data.place).font(.caption).opacity(0.85)
            Spacer(minLength: 0)
            Text(next.prayer.name).font(.title2.bold()).foregroundColor(Color(uiColor: Brand.goldBright))
            Text(data.clock(next.date)).font(.system(size: 30, weight: .bold, design: .rounded))
            Text("in \(Text(next.date, style: .relative))").font(.caption).opacity(0.85)
        }.lineLimit(1).minimumScaleFactor(0.6).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    private func medium(_ data: PrayerData, _ next: PrayerData.Moment) -> some View {
        // After Isha, the row moves on to tomorrow, so the next prayer is always in it.
        let row = (data.times(on: next.date) ?? []).filter { $0.prayer != .sunrise }
        return VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .firstTextBaseline) {
                Text(next.prayer.name).font(.title2.bold()).foregroundColor(Color(uiColor: Brand.goldBright))
                Text("in \(Text(next.date, style: .relative))").font(.subheadline)
                Spacer(minLength: 4)
                Text(data.place).font(.caption).opacity(0.85)
            }
            Spacer(minLength: 0)
            HStack(spacing: 4) {
                ForEach(row, id: \.prayer) { m in
                    let on = m == next
                    VStack(spacing: 4) {
                        Text(m.prayer.name).font(.caption.weight(.medium))
                        Text(shortClock(data, m.date)).font(.system(size: 17, weight: .bold, design: .rounded))
                    }
                    .foregroundColor(on ? Color(uiColor: Brand.deep) : .white)
                    .frame(maxWidth: .infinity).padding(.vertical, 9)
                    .background(RoundedRectangle(cornerRadius: 10).fill(on ? Color(uiColor: Brand.goldBright) : Color.white.opacity(0.1)))
                    .accessibilityElement(children: .ignore).accessibilityLabel("\(m.prayer.name), \(data.clock(m.date))")
                }
            }
        }.lineLimit(1).minimumScaleFactor(0.6)
    }

    /// "3:01": small spaces leave out AM and PM; the prayer's name already says which it is.
    private func shortClock(_ data: PrayerData, _ d: Date) -> String { data.clock(d).components(separatedBy: " ")[0] }
}

@main
struct WorshiplyWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "prayer", provider: Provider()) { entry in
            PrayerView(entry: entry).modifier(Backdrop()).widgetURL(URL(string: "worshiply://prayer.html"))
        }
        .configurationDisplayName("Prayer times")
        .description("The next prayer and today's times.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryInline, .accessoryCircular, .accessoryRectangular])
    }
}

/// The green background on the Home Screen; the Lock Screen draws its own.
struct Backdrop: ViewModifier {
    @Environment(\.widgetFamily) private var family
    private var home: Bool { family == .systemSmall || family == .systemMedium }
    private var green: LinearGradient { LinearGradient(colors: [Color(uiColor: Brand.green), Color(uiColor: Brand.deep)], startPoint: .top, endPoint: .bottom) }
    func body(content: Content) -> some View {
        if #available(iOS 17, *) {
            content.foregroundColor(home ? .white : nil).containerBackground(for: .widget) { if home { green } }
        } else if home {
            content.foregroundColor(.white).padding(16).frame(maxWidth: .infinity, maxHeight: .infinity).background(green)
        } else { content }
    }
}
