import AVFoundation
import CallKit
import Capacitor
import UIKit

/* A GirGir call as a call of the iPhone or iPad itself, like WhatsApp or Zoom
   (owner, 29 December): the green call sign at the top, the lock screen's call
   view, the headset's and the car's buttons, a phone call putting it on hold,
   and no music card.

   The sound stays the web page's own. CallKit starts a sound session in the
   app, and a session that does not mix stops the page's microphone, so ours
   only ever mixes and is never started by hand. native.js watches the sound
   after the start and takes the call out of the system if it stopped. */
@objc(CallsPlugin)
public class CallsPlugin: CAPPlugin, CAPBridgedPlugin, CXProviderDelegate {
    public let identifier = "CallsPlugin"
    public let jsName = "Calls"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finish", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "muted", returnType: CAPPluginReturnPromise)
    ]

    private let controller = CXCallController()
    private var uuid: UUID?
    private var name = "GirGir"
    private var isMuted = false

    private lazy var provider: CXProvider = {
        let c = CXProviderConfiguration()
        c.supportsVideo = false
        c.maximumCallGroups = 1
        c.maximumCallsPerCallGroup = 1
        c.supportedHandleTypes = [.generic]
        c.includesCallsInRecents = false
        c.iconTemplateImageData = CallsPlugin.icon()
        let p = CXProvider(configuration: c)
        p.setDelegate(self, queue: .main)
        return p
    }()

    private static func icon() -> Data? {
        guard let s = UIImage(systemName: "dot.radiowaves.left.and.right") else { return nil }
        let size = CGSize(width: 40, height: 40)
        return UIGraphicsImageRenderer(size: size).pngData { _ in
            let k = min(size.width / s.size.width, size.height / s.size.height)
            let w = s.size.width * k, h = s.size.height * k
            s.withTintColor(.white).draw(in: CGRect(x: (size.width - w) / 2, y: (size.height - h) / 2, width: w, height: h))
        }
    }

    private func update() -> CXCallUpdate {
        let u = CXCallUpdate()
        u.remoteHandle = CXHandle(type: .generic, value: name)
        u.localizedCallerName = name
        u.supportsHolding = true
        u.supportsDTMF = false
        u.supportsGrouping = false
        u.supportsUngrouping = false
        u.hasVideo = false
        return u
    }

    /* Known to the system from the start: a call asked for in the same moment as the
       first registration is refused ("maximum call groups", seen in the simulator). */
    override public func load() { DispatchQueue.main.async { _ = self.provider } }

    /* Someone is linked: {name}. Again with another name: only the name. */
    @objc func start(_ call: CAPPluginCall) {
        let n = String((call.getString("name") ?? "GirGir").prefix(40))
        DispatchQueue.main.async {
            self.name = n.isEmpty ? "GirGir" : n
            if let id = self.uuid {
                self.provider.reportCall(with: id, updated: self.update())
                call.resolve(["on": true])
                return
            }
            let id = UUID()
            self.uuid = id
            self.isMuted = false
            self.request(id, call, again: true)
        }
    }

    private func request(_ id: UUID, _ call: CAPPluginCall, again: Bool) {
        _ = provider
        let a = CXStartCallAction(call: id, handle: CXHandle(type: .generic, value: self.name))
        a.contactIdentifier = nil
        self.controller.request(CXTransaction(action: a)) { err in
            DispatchQueue.main.async {
                if let err = err {
                    CAPLog.print("Calls: refused", err.localizedDescription)
                    if again, self.uuid == id {
                        DispatchQueue.main.asyncAfter(deadline: .now() + 1) {
                            if self.uuid == id { self.request(id, call, again: false) } else { call.reject("over") }
                        }
                        return
                    }
                    if self.uuid == id { self.uuid = nil }
                    call.reject(err.localizedDescription)
                } else { call.resolve(["on": true]) }
            }
        }
    }

    /* The call ended in GirGir. */
    @objc func finish(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let id = self.uuid {
                self.uuid = nil
                self.provider.reportCall(with: id, endedAt: Date(), reason: .remoteEnded)
            }
            call.resolve()
        }
    }

    /* Muted in GirGir: the system's button shows it too. */
    @objc func muted(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async {
            if let id = self.uuid, on != self.isMuted {
                self.isMuted = on
                self.controller.request(CXTransaction(action: CXSetMutedCallAction(call: id, muted: on))) { _ in }
            }
            call.resolve()
        }
    }

    // MARK: what the system says

    public func providerDidReset(_ provider: CXProvider) {
        if uuid != nil { uuid = nil; notifyListeners("hangup", data: [:]) }
    }

    public func provider(_ provider: CXProvider, perform action: CXStartCallAction) {
        do {
            try AVAudioSession.sharedInstance().setCategory(.playAndRecord, mode: .voiceChat, options: [.mixWithOthers, .allowBluetoothHFP, .defaultToSpeaker])
        } catch { CAPLog.print("Calls: sound session", error.localizedDescription) }
        provider.reportCall(with: action.callUUID, updated: update())
        action.fulfill()
        provider.reportOutgoingCall(with: action.callUUID, startedConnectingAt: Date())
        provider.reportOutgoingCall(with: action.callUUID, connectedAt: Date())
    }

    public func provider(_ provider: CXProvider, perform action: CXEndCallAction) {
        if action.callUUID == uuid { uuid = nil; notifyListeners("hangup", data: [:]) }
        action.fulfill()
    }

    public func provider(_ provider: CXProvider, perform action: CXSetMutedCallAction) {
        if action.callUUID == uuid, action.isMuted != isMuted {
            isMuted = action.isMuted
            notifyListeners("mute", data: ["on": action.isMuted])
        }
        action.fulfill()
    }

    public func provider(_ provider: CXProvider, perform action: CXSetHeldCallAction) {
        if action.callUUID == uuid { notifyListeners("hold", data: ["on": action.isOnHold]) }
        action.fulfill()
    }

    public func provider(_ provider: CXProvider, didActivate audioSession: AVAudioSession) {
        notifyListeners("sound", data: ["on": true])
    }

    public func provider(_ provider: CXProvider, didDeactivate audioSession: AVAudioSession) {
        notifyListeners("sound", data: ["on": false])
    }
}

/* The page's window, with GirGir's own plugin added. */
class GirGirViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(CallsPlugin())
    }
}
