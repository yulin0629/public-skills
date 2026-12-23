// Decode every QR code in the given images with macOS Vision (no installs). macOS only.
//   swift scripts/qr-check.swift assets/qr-a.png shots/07-links-b2.png ...
// Prints one line per code: file, horizontal centre (0 = left edge, 1 = right edge), decoded text.
// Run it on the source images AND on 1920x1080 screenshots of the pages that show them: that proves each code still
// decodes at its on-screen size and that its position matches the label drawn under it.
import Foundation
import Vision
import AppKit
for path in CommandLine.arguments.dropFirst() {
  let name = (path as NSString).lastPathComponent
  guard let img = NSImage(contentsOfFile: path), let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else { print("\(name)\tLOAD-FAILED"); continue }
  let req = VNDetectBarcodesRequest(); req.symbologies = [.qr]
  do { try VNImageRequestHandler(cgImage: cg, options: [:]).perform([req]) } catch { print("\(name)\tERROR \(error)"); continue }
  let res = (req.results ?? []).sorted { $0.boundingBox.minX < $1.boundingBox.minX }
  if res.isEmpty { print("\(name)\tNO-QR-FOUND") }
  for r in res { print("\(name)\tx=\(String(format: "%.2f", r.boundingBox.midX))\t\(r.payloadStringValue ?? "?")") }
}
