// tray_app.swift — macOS menu bar launcher for the Mega Tanks server.
//
// Not compiled directly: "Start Mega Tanks.command" substitutes the placeholders
// below at build time and produces "Mega Tanks.app" in the project root
// (a LSUIElement bundle — menu bar only, no Dock icon).
//
// Behavior: starts the server on launch, shows a menu bar item with a running/stopped
// status label, and offers a single "Stop and Quit" action.

import AppKit
import Foundation

private let projectRoot = "__PROJECT_ROOT__"
private let pythonPath = "__PYTHON__"
private let port = "__PORT__"

final class TrayApp: NSObject, NSApplicationDelegate {
    private var statusItem: NSStatusItem!
    private var statusLabel: NSMenuItem!
    private var server: Process?
    private var poll: Timer?
    private var lockFD: Int32 = -1
    private var startError: String?

    func applicationDidFinishLaunching(_ notification: Notification) {
        guard acquireSingleInstanceLock() else {
            NSApp.terminate(nil)
            return
        }

        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)

        let menu = NSMenu()
        statusLabel = NSMenuItem(title: "Starting…", action: nil, keyEquivalent: "")
        statusLabel.isEnabled = false
        menu.addItem(statusLabel)
        menu.addItem(.separator())

        let stopItem = NSMenuItem(title: "Stop and Quit", action: #selector(stopAndQuit), keyEquivalent: "")
        stopItem.target = self
        menu.addItem(stopItem)
        statusItem.menu = menu

        launchServer()

        poll = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
            self?.refreshStatus()
        }
        refreshStatus()
    }

    func applicationWillTerminate(_ notification: Notification) {
        poll?.invalidate()
        stopServer()
    }

    // MARK: - Server lifecycle

    private func launchServer() {
        let process = Process()
        process.executableURL = URL(fileURLWithPath: pythonPath)
        process.arguments = ["-m", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", port]
        process.currentDirectoryURL = URL(fileURLWithPath: projectRoot)
        if let log = openLogFile() {
            process.standardOutput = log
            process.standardError = log
        }

        do {
            try process.run()
            server = process
        } catch {
            startError = error.localizedDescription
        }
    }

    private func stopServer() {
        guard let process = server, process.isRunning else { return }

        process.terminate()
        let deadline = Date().addingTimeInterval(5)
        while process.isRunning && Date() < deadline {
            usleep(100_000)
        }
        if process.isRunning {
            kill(process.processIdentifier, SIGKILL)
        }
        server = nil
    }

    @objc private func stopAndQuit() {
        stopServer()
        NSApp.terminate(nil)
    }

    private func refreshStatus() {
        let running = server?.isRunning ?? false

        statusItem.button?.title = running ? "Mega Tanks: Running" : "Mega Tanks: Stopped"
        statusItem.button?.toolTip = "Mega Tanks — http://localhost:\(port)"
        statusItem.button?.image = NSImage(
            systemSymbolName: running ? "play.circle.fill" : "stop.circle",
            accessibilityDescription: nil
        )
        statusItem.button?.image?.isTemplate = true
        statusItem.button?.appearsDisabled = !running

        if let error = startError {
            statusLabel.title = "Failed to start: \(error)"
        } else if running {
            statusLabel.title = "Running — http://localhost:\(port)"
        } else {
            statusLabel.title = "Stopped"
        }
    }

    // MARK: - Helpers

    private func openLogFile() -> FileHandle? {
        let path = URL(fileURLWithPath: projectRoot).appendingPathComponent("server.log").path
        if !FileManager.default.fileExists(atPath: path) {
            FileManager.default.createFile(atPath: path, contents: nil)
        }
        guard let handle = try? FileHandle(forWritingTo: URL(fileURLWithPath: path)) else { return nil }
        handle.seekToEndOfFile()
        return handle
    }

    private func acquireSingleInstanceLock() -> Bool {
        let path = (NSTemporaryDirectory() as NSString).appendingPathComponent("megatanks-tray.lock")
        lockFD = open(path, O_CREAT | O_RDWR, 0o644)
        guard lockFD >= 0 else { return true }
        return flock(lockFD, LOCK_EX | LOCK_NB) == 0
    }
}

let app = NSApplication.shared
let trayDelegate = TrayApp()
app.delegate = trayDelegate
app.setActivationPolicy(.accessory)
app.run()
