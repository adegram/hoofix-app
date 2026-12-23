import CoreLocation
import UIKit
import UserNotifications

/// Where the phone is. It never blocks the app: if they'd rather not say, the answer is nil.
final class LocationService: NSObject, CLLocationManagerDelegate {
    static let shared = LocationService()
    private let manager = CLLocationManager()
    private var waiting: [CheckedContinuation<Place?, Never>] = []
    private var askingLocation = false
    private var onMove: ((Place) -> Void)?
    private var lastSent = Date.distantPast

    override init() {
        super.init()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyHundredMeters
    }

    func current() async -> Place? {
        await withCheckedContinuation { answer in
            waiting.append(answer)
            askingLocation = true
            proceed()
        }
    }

    /// While a Fixer is on the way and the app is open, tell the client where they are.
    func shareTrip(_ onMove: @escaping (Place) -> Void) {
        self.onMove = onMove
        manager.distanceFilter = 40
        proceed()
    }

    func stopSharing() {
        onMove = nil
        manager.stopUpdatingLocation()
        manager.distanceFilter = kCLDistanceFilterNone
    }

    private func proceed() {
        switch manager.authorizationStatus {
        case .notDetermined: manager.requestWhenInUseAuthorization()
        case .authorizedAlways, .authorizedWhenInUse:
            if askingLocation {
                askingLocation = false
                manager.requestLocation()
                Task { try? await Task.sleep(for: .seconds(9)); answer(manager.location.map(Place.init)) }
            }
            if onMove != nil { manager.startUpdatingLocation() }
        default: answer(nil)
        }
    }

    private func answer(_ place: Place?) {
        let all = waiting
        waiting = []
        askingLocation = false
        all.forEach { $0.resume(returning: place) }
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        if manager.authorizationStatus != .notDetermined, askingLocation || onMove != nil { proceed() }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let place = locations.last.map(Place.init) else { return }
        answer(place)
        if let onMove, Date.now.timeIntervalSince(lastSent) > 8 { lastSent = .now; onMove(place) }
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) { answer(manager.location.map(Place.init)) }
}

extension Place {
    init(_ l: CLLocation) { self.init(lat: l.coordinate.latitude, lng: l.coordinate.longitude) }
    var coordinate: CLLocationCoordinate2D { .init(latitude: lat, longitude: lng) }
    func km(to other: Place) -> Double { hypot((lat - other.lat) * 111, (lng - other.lng) * 110) }
    var nearestArea: Catalog.Area { Catalog.areas.min { km(to: $0.place) < km(to: $1.place) }! }
}

/// Phone notifications, sent by Apple's service on behalf of our server.
enum Notifications {
    /// Asked after posting a job or going online, when the reason is clear.
    static func ask() async {
        let allowed = (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])) ?? false
        if allowed { UIApplication.shared.registerForRemoteNotifications() }
    }

    static func registerIfAllowed() {
        Task {
            let settings = await UNUserNotificationCenter.current().notificationSettings()
            if settings.authorizationStatus == .authorized { UIApplication.shared.registerForRemoteNotifications() }
        }
    }

    static func save(_ deviceToken: Data) async {
        let hex = deviceToken.map { String(format: "%02x", $0) }.joined()
        #if DEBUG
        let token = "apns-dev:" + hex // builds run from Xcode use Apple's test service
        #else
        let token = "apns:" + hex
        #endif
        if let _: Done = try? await API.shared.send("POST", "me/push", ["token": token]) { AppModel.shared.pushToken = token }
    }
}
