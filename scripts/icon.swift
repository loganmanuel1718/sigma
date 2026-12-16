// Render the folded Sigma mark at each real macOS icon size.
import AppKit

let folder = URL(fileURLWithPath: CommandLine.arguments[1])
func color(_ hex: Int) -> NSColor {
  NSColor(
    srgbRed: CGFloat((hex >> 16) & 255) / 255, green: CGFloat((hex >> 8) & 255) / 255,
    blue: CGFloat(hex & 255) / 255, alpha: 1)
}
func render(_ size: Int, _ scale: Int) throws {
  let pixels = size * scale
  let image = NSBitmapImageRep(
    bitmapDataPlanes: nil, pixelsWide: pixels, pixelsHigh: pixels,
    bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
    colorSpaceName: .deviceRGB,
    bytesPerRow: 0, bitsPerPixel: 0)!
  NSGraphicsContext.saveGraphicsState()
  defer { NSGraphicsContext.restoreGraphicsState() }
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: image)
  let cg = NSGraphicsContext.current!.cgContext
  cg.scaleBy(x: CGFloat(pixels) / 1024, y: CGFloat(pixels) / 1024)
  let body = NSBezierPath(
    roundedRect: NSRect(x: 100, y: 100, width: 824, height: 824), xRadius: 184, yRadius: 184)
  cg.saveGState()
  cg.setShadow(
    offset: CGSize(width: 0, height: -20), blur: 36,
    color: color(0x112655).withAlphaComponent(0.28).cgColor)
  color(0x1441cc).setFill()
  body.fill()
  cg.restoreGState()
  NSGradient(colors: [color(0x133dcc), color(0x1462ff), color(0x44a6ff)])!.draw(in: body, angle: 76)
  NSColor.white.withAlphaComponent(0.4).setStroke()
  body.lineWidth = 4
  body.stroke()
  func ribbon(_ points: [(Int, Int)], _ start: Int, _ end: Int) {
    let path = NSBezierPath()
    for (i, p) in points.enumerated() {
      let point = NSPoint(x: p.0, y: 1024 - p.1)
      if i == 0 { path.move(to: point) } else { path.line(to: point) }
    }
    path.close()
    NSGradient(starting: color(start), ending: color(end))!.draw(in: path, angle: 90)
  }
  ribbon([(266, 259), (774, 259), (652, 394), (401, 394)], 0xb8dcff, 0xffffff)
  ribbon([(401, 630), (774, 630), (652, 765), (266, 765)], 0xffffff, 0xbcdfff)
  ribbon(
    [(266, 259), (452, 259), (705, 512), (452, 765), (266, 765), (519, 512)], 0xe6f5ff, 0xffffff)
  let file = "icon_\(size)x\(size)" + (scale == 2 ? "@2x" : "") + ".png"
  try image.representation(using: .png, properties: [:])!.write(
    to: folder.appendingPathComponent(file))
}
for size in [16, 32, 128, 256, 512] {
  for scale in [1, 2] { try render(size, scale) }
}
