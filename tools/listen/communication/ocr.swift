import Foundation
import Vision
import CoreGraphics
let pdf = CGPDFDocument(URL(fileURLWithPath: CommandLine.arguments[1]) as CFURL)!
let out = CommandLine.arguments[2]
for n in 1...pdf.numberOfPages {
  autoreleasepool {
    let page = pdf.page(at: n)!, box = page.getBoxRect(.cropBox), k: CGFloat = 200/72
    let W = Int(box.width*k), H = Int(box.height*k)
    let c = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
    c.setFillColor(gray: 1, alpha: 1); c.fill(CGRect(x:0,y:0,width:W,height:H))
    c.scaleBy(x: k, y: k); c.translateBy(x: -box.minX, y: -box.minY); c.drawPDFPage(page)
    let r = VNRecognizeTextRequest(); r.recognitionLevel = .accurate; r.recognitionLanguages = ["fr-FR"]; r.usesLanguageCorrection = true
    try? VNImageRequestHandler(cgImage: c.makeImage()!, options: [:]).perform([r])
    let t = (r.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n")
    try! t.write(toFile: String(format: "%@/%03d.txt", out, n), atomically: true, encoding: .utf8)
  }
}
