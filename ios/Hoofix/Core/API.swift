import Foundation
import UIKit

/// A problem to show the person, in plain words.
struct APIError: LocalizedError {
    let message: String
    var status = 0
    var code: String?
    var errorDescription: String? { message }
}

/// Talks to the Hoofix server.
final class API {
    static let shared = API()

    /// Set per build in Config/Debug.xcconfig and Config/Release.xcconfig.
    let base: URL = {
        #if DEBUG
        if let test = ProcessInfo.processInfo.environment["HOOFIX_API_URL"], let url = URL(string: test) { return url }
        #endif
        let text = Bundle.main.object(forInfoDictionaryKey: "HoofixServer") as? String ?? ""
        return URL(string: text) ?? URL(string: "http://localhost:8080")!
    }()

    var token: String?
    /// Called when the server says the session has ended.
    var onSignedOut: ((String) -> Void)?

    private let session: URLSession = {
        let c = URLSessionConfiguration.default
        c.timeoutIntervalForRequest = 20
        return URLSession(configuration: c)
    }()

    private let decoder: JSONDecoder = {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .custom { decoder in
            let text = try decoder.singleValueContainer().decode(String.self)
            if let date = try? Date(text, strategy: Date.ISO8601FormatStyle(includingFractionalSeconds: true)) { return date }
            return try Date(text, strategy: .iso8601)
        }
        return d
    }()

    func page(_ path: String) -> URL { base.appending(path: path) }
    func photo(_ id: String) -> URL { base.appending(path: "api/files/\(id)") }

    func get<T: Decodable>(_ path: String, _ query: [String: String] = [:]) async throws -> T {
        try await send(request("GET", path, query: query))
    }

    /// Send JSON. Values that are nil are left out.
    @discardableResult
    func send<T: Decodable>(_ method: String, _ path: String, _ body: [String: Any?] = [:]) async throws -> T {
        var r = request(method, path)
        r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        r.httpBody = try JSONSerialization.data(withJSONObject: body.compactMapValues { $0 })
        return try await send(r)
    }

    enum PhotoKind: String { case id, face, work, job }

    /// Shrink a photo and upload it. Redrawing it also drops hidden details such as where it was taken.
    func upload(_ image: UIImage, as kind: PhotoKind) async throws -> String {
        guard let jpeg = image.readyToUpload(maxSide: kind == .face ? 640 : 1400, square: kind == .face) else {
            throw APIError(message: "We couldn’t read that photo. Try another one.")
        }
        let line = "hoofix-\(UUID().uuidString)"
        var body = Data("--\(line)\r\nContent-Disposition: form-data; name=\"file\"; filename=\"photo.jpg\"\r\nContent-Type: image/jpeg\r\n\r\n".utf8)
        body.append(jpeg)
        body.append(Data("\r\n--\(line)--\r\n".utf8))
        var r = request("POST", "files", query: ["kind": kind.rawValue])
        r.timeoutInterval = 60
        r.setValue("multipart/form-data; boundary=\(line)", forHTTPHeaderField: "Content-Type")
        r.httpBody = body
        let new: NewID = try await send(r)
        return new.id
    }

    private func request(_ method: String, _ path: String, query: [String: String] = [:]) -> URLRequest {
        var url = base.appending(path: "api/" + path)
        if !query.isEmpty { url.append(queryItems: query.map { URLQueryItem(name: $0.key, value: $0.value) }) }
        var r = URLRequest(url: url)
        r.httpMethod = method
        if let token { r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        return r
    }

    private struct ErrorReply: Decodable { let error: String?; let code: String? }

    private func send<T: Decodable>(_ r: URLRequest) async throws -> T {
        let data: Data, reply: URLResponse
        do {
            (data, reply) = try await session.data(for: r)
        } catch let e as URLError where e.code == .cancelled {
            throw CancellationError()
        } catch is CancellationError {
            throw CancellationError()
        } catch {
            throw APIError(message: "We can’t reach Hoofix. Check your internet and try again.")
        }
        let status = (reply as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(status) else {
            let e = try? decoder.decode(ErrorReply.self, from: data)
            let usedToken = r.value(forHTTPHeaderField: "Authorization")
            if status == 401, let token, usedToken == "Bearer \(token)" { onSignedOut?(e?.error ?? "Sign in again to continue.") }
            throw APIError(message: e?.error ?? "Something went wrong. Try again.", status: status, code: e?.code)
        }
        do {
            return try decoder.decode(T.self, from: data)
        } catch {
            #if DEBUG
            print("Couldn’t read the reply to \(r.url?.path() ?? ""):", error)
            #endif
            throw APIError(message: "Something went wrong. Try again.", status: status)
        }
    }
}

extension UIImage {
    func readyToUpload(maxSide: CGFloat, square: Bool) -> Data? {
        guard size.width > 0, size.height > 0 else { return nil }
        let crop = square ? CGSize(width: min(size.width, size.height), height: min(size.width, size.height)) : size
        let scale = min(1, maxSide / max(crop.width, crop.height))
        let out = CGSize(width: crop.width * scale, height: crop.height * scale)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = true
        return UIGraphicsImageRenderer(size: out, format: format).jpegData(withCompressionQuality: 0.8) { _ in
            let full = CGSize(width: size.width * scale, height: size.height * scale)
            draw(in: CGRect(x: (out.width - full.width) / 2, y: (out.height - full.height) / 2, width: full.width, height: full.height))
        }
    }
}
