import Foundation

// What the server sends and receives. Field names match the server's JSON exactly.

nonisolated enum Side: String, Codable { case client, fixer }

nonisolated enum PayMethod: String, Codable {
    case transfer, card, cash
    var name: String {
        switch self {
        case .transfer: "Bank transfer"
        case .card: "Card"
        case .cash: "Cash"
        }
    }
}

nonisolated struct ServerConfig: Decodable {
    let demo: Bool
    let feePercent: Double
    let payMethods: [PayMethod]
}

nonisolated struct Service: Codable, Hashable {
    var name: String
    var price: Int
}

nonisolated struct Place: Codable, Equatable {
    let lat: Double
    let lng: Double
}

/// The signed-in person.
nonisolated struct Me: Decodable {
    struct FixerProfile: Decodable {
        enum Status: String, Decodable { case draft, pending, approved, rejected }
        let trade: String
        let bio: String
        let visitFee: Int
        let status: Status
        let rejectReason: String?
        let online: Bool
        let photo: String?
        let hasId: Bool
        let work: [String]
        let services: [Service]
        let rating: Double?
        let jobsDone: Int
    }
    let id: String
    let phone: String
    let name: String
    let area: String
    let lat: Double?
    let lng: Double?
    let unread: Int
    let fixer: FixerProfile?

    /// True once their Fixer profile has been sent for checking.
    var isFixer: Bool { fixer.map { $0.status != .draft } ?? false }
}

/// A Fixer as shown in lists.
nonisolated struct FixerCard: Decodable, Identifiable {
    let id: String
    let name: String
    let photo: String?
    let trade: String
    let visitFee: Int
    let jobsDone: Int
    let rating: Double?
    let ratingCount: Int
    let online: Bool?
    let km: Double?
}

/// A Fixer's full profile page.
nonisolated struct FixerProfile: Decodable, Identifiable {
    struct Review: Decodable {
        let stars: Int
        let tags: [String]
        let comment: String
        let by: String
    }
    let id: String
    let name: String
    let photo: String?
    let trade: String
    let visitFee: Int
    let jobsDone: Int
    let rating: Double?
    let ratingCount: Int
    let online: Bool
    let km: Double?
    let bio: String
    let services: [Service]
    let work: [String]
    let reviews: [Review]
}

nonisolated enum JobStatus: String, Decodable {
    case open, booked, onWay = "on_way", arrived, working, finished, paid, cancelled, expired
    var isLive: Bool { ![.paid, .cancelled, .expired].contains(self) }
}

/// One job. The server leaves out anything this person shouldn't see, such as the address, so many fields are optional.
nonisolated struct Job: Decodable, Identifiable {
    struct Person: Decodable { let id: String; let name: String }
    struct Direct: Decodable { let id: String; let name: String; let declined: Bool }
    struct Review: Decodable { let stars: Int }
    struct MyOffer: Decodable { let price: Int; let status: String }
    struct Offer: Decodable, Identifiable { let id: String; let price: Int; let km: Double?; let fixer: FixerCard }

    let id: String
    let role: Side
    let status: JobStatus
    let trade: String
    let description: String
    let photo: String?
    let price: Int
    let when: String
    let day: String
    let area: String
    let paidAt: Date?
    let payMethod: PayMethod?
    let visitOnly: Bool
    let cancelReason: String?
    let cancelledByMe: Bool
    let client: Person
    let fixer: FixerCard?
    let km: Double?
    let address: String?
    let lat: Double?
    let lng: Double?
    let fixerAt: Place?
    let code: String?
    let offerCount: Int?
    let direct: Direct?
    let review: Review?
    let myOffer: MyOffer?
    let offers: [Offer]?
    let fee: Int?
    let stars: Int?

    var place: Place? { lat.flatMap { la in lng.map { Place(lat: la, lng: $0) } } }
    /// The server only sends a fee to the Fixer who has the job.
    var isMineAsFixer: Bool { fee != nil }
    var fixerKeeps: Int { price - (fee ?? 0) }
}

nonisolated struct ChatThread: Decodable, Identifiable {
    struct Other: Decodable { let id: String; let name: String; let photo: String? }
    let id: String
    let at: Date
    let role: Side
    let last: String
    let unread: Int
    let other: Other
}

nonisolated struct ChatMessage: Decodable, Identifiable {
    let id: String
    let me: Bool
    let text: String
    let at: Date
}

nonisolated struct Conversation: Decodable {
    struct Other: Decodable { let id: String; let name: String }
    let other: Other
    var messages: [ChatMessage]
}

nonisolated struct Earnings: Decodable {
    struct Day: Decodable { let day: String; let amount: Int; let jobs: Int }
    struct Finished: Decodable, Identifiable { let id: String; let description: String; let price: Int; let fee: Int; let method: PayMethod; let at: Date }
    struct Withdrawal: Decodable, Identifiable { let id: String; let amount: Int; let bank: String; let last4: String; let status: String; let at: Date }
    let balance: Int
    let feePercent: Double
    let days: [Day]
    let history: [Finished]
    let withdrawals: [Withdrawal]
}

nonisolated struct BlockedPerson: Decodable, Identifiable { let id: String; let name: String }

// Small replies
nonisolated struct CodeSent: Decodable { let phone: String; let devCode: String? }
nonisolated struct SignedIn: Decodable { let token: String; let me: Me }
nonisolated struct NewID: Decodable { let id: String }
nonisolated struct PhoneNumber: Decodable { let phone: String }
nonisolated struct JobReply: Decodable { let job: Job?; let url: String? }
nonisolated struct Done: Decodable {}
