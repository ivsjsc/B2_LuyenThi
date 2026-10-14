/**
 * spelling-rules.mjs — bộ quy tắc chính tả dùng chung cho audit (quét) và
 * fixer (áp dụng). Mỗi mapping TYPO_MAP đã đối soát với tài liệu chuẩn bộ 600
 * câu Cục Đường bộ (reports/external-minhmvp-600.json) / tên biển QCVN trước
 * khi thêm — nguyên tắc Zero Business Logic Drift: chỉ sửa chuỗi text, không
 * động tới id, thứ tự options, correctIndex.
 */

export const TYPO_MAP = [
  { re: /Tc độ/g, fix: 'Tốc độ', reason: 'gõ tắt "Tc" -> "Tốc" (Q368, đã đối soát)' },
  { re: /háo hiêu\. chỉ dẫn/g, fix: 'báo hiệu, chỉ dẫn', reason: 'OCR: "báo hiệu, chỉ dẫn" (Q385, đối soát EXT id 381)' },
  { re: /háo hiêu/g, fix: 'báo hiệu', reason: 'OCR nhầm "báo hiệu"' },
  { re: /nàv/g, fix: 'này', reason: 'OCR nhầm v->y (Q385)' },
  { re: /đươc/g, fix: 'được', reason: 'OCR thiếu dấu (Q385, Q521)' },
  { re: /quvền/g, fix: 'quyền', reason: 'OCR nhầm v->y (Q385)' },
  { re: /diao nhau/g, fix: 'giao nhau', reason: 'OCR nhầm d->g (Q385)' },
  { re: /biền/g, fix: 'biển', reason: 'OCR thêm dấu huyền sai (Q408)' },
  { re: /vạch kè đường/g, fix: 'vạch kẻ đường', reason: 'thuật ngữ chuẩn "vạch kẻ đường" (Q479); tên biển "Kè, vực sâu" không bị chạm nhờ tiền tố "vạch"' },
  { re: /điều chinh/g, fix: 'điều chỉnh', reason: 'thiếu dấu hỏi (Q246, Q418)' },
  { re: /điều chính/g, fix: 'điều chỉnh', reason: 'OCR nhầm dấu (Q246)' },
  { re: /cẩn phải/g, fix: 'cần phải', reason: 'sai dấu thanh (Q418)' },
  { re: /tắt cả/g, fix: 'tất cả', reason: 'sai dấu thanh (Q10, Q16, Q82, Q334, Q443, Q538)' },
  { re: /tuôi/g, fix: 'tuổi', reason: 'OCR thiếu dấu hỏi (Q55)' },
  { re: /Đốc xuống/g, fix: 'Dốc xuống', reason: 'sai dấu thanh, đối chiếu Q420 "Dốc lên" (Q419)' },
  { re: /phải trồng/g, fix: 'phải trống', reason: 'quy tắc nhường đường chuẩn "bên phải trống" (Q490, Q517, Q525, Q593)' },
  { re: /rẽ trải/g, fix: 'rẽ trái', reason: 'OCR nhầm ai->ay (Q445, Q544)' },
  { re: /Rẽ trải/g, fix: 'Rẽ trái', reason: 'OCR nhầm ai->ay, viết hoa (Q589)' },
  { re: /Rế trải/g, fix: 'Rẽ trái', reason: 'OCR nhầm (Q593)' },
  { re: /re trái/g, fix: 'rẽ trái', reason: 'OCR thiếu dấu ngã (Q517)' },
  { re: /\(dã qua/g, fix: '(đã qua', reason: 'OCR thiếu dấu (Q544)' },
  { re: /phạm vì/g, fix: 'phạm vi', reason: 'thừa dấu (Q445)' },
  { re: /đẳng sau/g, fix: 'đằng sau', reason: 'OCR nhầm (Q445)' },
  { re: /tin hiệu/g, fix: 'tín hiệu', reason: 'thiếu dấu (Q92, Q101, Q257, Q271, Q538, Q563)' },
  { re: /củng cắp/g, fix: 'cùng cấp', reason: 'OCR "cùng cấp" (Q488, Q517, Q540)' },
  { re: /\bcủng\b/g, fix: 'cùng', reason: 'sai dấu (Q29, Q382, Q391, Q506)' },
  { re: /Xe tu tiên/g, fix: 'Xe ưu tiên', reason: 'OCR "Xe ưu tiên" (Q489 — giải thích sa hình thứ tự ưu tiên)' },
  { re: /Đường cùng\. cấp/g, fix: 'Đường cùng cấp', reason: 'dấu chấm lạc (Q487, Q490)' },
  { re: /bồn hướng/g, fix: 'bốn hướng', reason: 'OCR nhầm (Q519, Q521, đối soát EXT id 521 "Cả bốn hướng.")' },
  { re: /lệnh cám/g, fix: 'lệnh cấm', reason: 'OCR tên biển "Hết tất cả các lệnh cấm" (Q443)' },
  { re: /Thử tự/g, fix: 'Thứ tự', reason: 'OCR nhầm (Q487)' },
  { re: /bên phái/g, fix: 'bên phải', reason: 'OCR sai dấu trong cụm chuẩn (Q148, Q506)' },
  { re: /uu tiên/g, fix: 'ưu tiên', reason: 'OCR thiếu dấu móc (Q487)' },
  { re: /đền báo/g, fix: 'đèn báo', reason: 'OCR nhầm (Q271 "đèn báo hãm")' },
  { re: /kết cầu/g, fix: 'kết cấu', reason: 'OCR nhầm thuật ngữ "kết cấu" (Q271)' },
  { re: /ồn định/g, fix: 'ổn định', reason: 'OCR nhầm "ổn định" (Q271)' },
  { re: /Cảý 1và2/g, fix: 'Cả ý 1 và 2', reason: 'dính chữ OCR (Q241)' },
  { re: /Ýtvàý2/g, fix: 'Ý 1 và ý 2', reason: 'OCR nhầm "1"->"t" + dính chữ (Q578, đối soát EXT id 578)' },
  { re: /theit61 kế/g, fix: 'thiết kế', reason: 'OCR vỡ chữ (Q103 "Xe thiết kế nhỏ hơn 70km/h")' },
  { re: /heiu65/g, fix: 'hiệu', reason: 'OCR vỡ chữ (Q569 "tín hiệu đèn đỏ")' },
  { re: /dnah2/g, fix: 'dành', reason: 'OCR vỡ chữ (Q573 "vạch kẻ đường dành cho người đi bộ")' },
  { re: /khogn6/g, fix: 'không', reason: 'OCR vỡ chữ (Q598 "không được vượt")' },
  { re: /4bị/g, fix: '4 bị', reason: 'số dính chữ (Q523)' },
  { re: /Mô 0ô/g, fix: 'Mô tô', reason: 'OCR nhầm 0->tô (Q527)' },
  { re: /'W\./g, fix: 'W.', reason: 'dấu nháy đơn lạc (Q382, Q390, Q391, Q410)' },
  { re: /chắp hành/g, fix: 'chấp hành', reason: 'OCR nhầm (Q47, Q84, Q538)' },
  { re: /Đề điều/g, fix: 'Để điều', reason: 'OCR nhầm (Q594)' },
  { re: /khiễn/g, fix: 'khiển', reason: 'OCR nhầm dấu (Q547, Q594 "điều khiển")' },
  { re: /đàm bảo/g, fix: 'đảm bảo', reason: 'OCR nhầm (Q228, Q600)' },
  { re: /ð tô/g, fix: 'ô tô', reason: 'ký tự eth hỏng encoding (Q221, Q271)' },
  { re: /nào ghỉ dưới đây/g, fix: 'nào dưới đây', reason: 'OCR thừa chữ (Q271, đối soát EXT id 271 nguyên văn "môi trường nào dưới đây?")' },
  { re: /qương/g, fix: 'gương', reason: 'OCR nhầm q->g (Q17 "gương cầu")' },
  { re: /coc tiêu/g, fix: 'cọc tiêu', reason: 'OCR mất dấu (Q17)' },
  { re: /cùng cắp/g, fix: 'cùng cấp', reason: 'OCR sai dấu thuật ngữ "đường cùng cấp" (Q390, Q491, Q493, Q496, Q501, Q504)' },
  { re: /\bcâp\b/g, fix: 'cấp', reason: 'OCR thiếu dấu (Q506)' },
  { re: /\bcắp\b/g, fix: 'cấp', reason: 'OCR sai dấu thanh thuật ngữ "cấp" (cấp phép / khẩn cấp / cấp cứu / cung cấp / sát hạch cấp GPLX) — 22 câu Q19,30,41,77,79,105,110,111,177,178,185,206,252,258,259,282,297,298,299,304,464,471; đối soát EXT id 250,276,291,292,296 + tiếng Việt chuẩn không có từ cắp trong các ngữ cảnh này' },
  { re: /\bth[ắẳ]m\b(?=\s+quyền)/g, fix: 'thẩm', reason: 'OCR sai dấu thuật ngữ "thẩm quyền" (Q19 "thắm quyền", Q77 "thẳm quyền")' },
  { re: /ngược chiêu/g, fix: 'ngược chiều', reason: 'OCR nhầm (Q117, Q329, Q545)' },
  { re: /quay đâu/g, fix: 'quay đầu', reason: 'OCR sai dấu (Q41, Q323)' },
  { re: /Cám đổ/g, fix: 'Cấm đỗ', reason: 'OCR tên biển "Cấm đỗ xe" (Q557)' },
  { re: /\bđổ xe\b/g, fix: 'đỗ xe', reason: 'thuật ngữ "đỗ xe" (Q557)' },
  { re: /Lê đường/g, fix: 'Lề đường', reason: 'OCR thiếu dấu (Q411)' },
  { re: /câu cát/g, fix: 'cầu cất', reason: 'OCR nhầm tên biển "cầu cất" (Q405)' },
  { re: /\bõ tô\b/g, fix: 'ô tô', reason: 'OCR sai dấu (Q323)' },
  { re: /đi đực/g, fix: 'đi được', reason: 'OCR vỡ chữ (Q507)' },
  { re: /bắt kỳ/g, fix: 'bất kỳ', reason: 'OCR nhầm (Q331, Q332)' },
  { re: /km[íi]h/g, fix: 'km/h', reason: 'OCR dấu "/" thành "i" — đơn vị tốc độ km/h (Q124-Q140; dạng chuẩn "50km/h" đã tồn tại trong cùng giải thích)' },
  { re: /tắn/g, fix: 'tấn', reason: 'OCR sai dấu đơn vị "tấn" (Q129-Q139, Q335; đối soát EXT "3,5 tấn")' },
  { re: /lái ï/g, fix: 'lái xe', reason: 'OCR ký tự lạ U+00EF (Q138; đối soát Q137 "người lái xe phải duy trì")' },
  { re: /dỡ \(A\)/g, fix: 'dB (A)', reason: 'OCR đơn vị "dB (A)" (Q276; đối soát phương án cùng câu "90 dB (A)")' },
  { re: /(\d)(mét|năm|dB)\b/g, fix: '$1 $2', reason: 'thiếu khoảng trắng sau số (Q100, Q163, Q276, Q284)' },
  // ---- nhóm "cắm" <-> "cấm" (đối soát tên biển QCVN + giải thích chuẩn) ----
  { re: /Cắm (rẽ|đi|ô|mô|xe|máy|người|đỗ|lùi|vượt|õ)/g, fix: 'Cấm $1', reason: 'OCR tên biển cấm P/R trong giải thích' },
  { re: /Đường cắm/g, fix: 'Đường cấm', reason: 'tên biển P.101 "Đường cấm" (Q329, Q330, Q353, Q354)' },
  { re: /Hết cắm vượt/g, fix: 'Hết cấm vượt', reason: 'tên biển P.125 (Q312, Q313, Q314)' },
  { re: /thì cắm/g, fix: 'thì cấm', reason: 'OCR nhầm động từ cấm (Q308, Q346, Q347)' },
  { re: /không cắm/g, fix: 'không cấm', reason: 'OCR nhầm (Q309, Q316, Q327, Q328, Q512)' },
  { re: /khu vực cắm dừng/g, fix: 'khu vực cấm dừng', reason: 'quy tắc "Cấm lùi" (Q42)' },
  { re: /là cắm/g, fix: 'là cấm', reason: 'OCR nhầm (Q330)' },
  { re: /cắm (rẽ|quay|theo)/g, fix: 'cấm $1', reason: 'OCR nhầm tên hành vi cấm (Q316-Q322, Q326, Q353, Q354, Q522)' },
  { re: /["“]cắm (rẽ|đi|ô|mô|xe|máy)/g, fix: '"Cấm $1', reason: 'tên biển trong ngoặc kép (Q539)' },
  { re: /có cấm biển dưới đây/g, fix: 'có cắm biển dưới đây', reason: 'nguyên văn đề chuẩn "đường có cắm biển" (Q466, Q467 — ngược hướng với các rule trên)' },
];

/** Chuẩn hóa định dạng an toàn sau khi đã áp TYPO_MAP. */
export function applySafeFormat(s) {
  return (
    s
      .normalize('NFC')
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      // dấu chấm lạc giữa câu: "hay. không" -> "hay không" (tiếng Việt chuẩn không có
      // câu mới bắt đầu bằng chữ thường)
      .replace(/(?<=\p{L})\. (?=\p{Ll})/gu, ' ')
      .replace(/\s+([,.:;!?])/g, '$1') // space trước dấu câu
      .replace(/([,;:])(?=\p{L}{2,})/gu, '$1 ') // thiếu space sau dấu câu trước từ >=2 ký tự
      .replace(/[^\S\n]{2,}/g, ' ') // gộp khoảng trắng kép
      .trim()
  );
}

/**fixText = chuẩn hóa định dạng trước (gải dấu chấm lạc/khoảng trắng để TYPO_MAP không bị ngăn giữa), rồi áp dụng TYPO_MAP, chuẩn hóa lại lần cuối. */
export function fixText(s) {
  let out = applySafeFormat(s);
  for (const t of TYPO_MAP) {
    t.re.lastIndex = 0;
    out = out.replace(t.re, t.fix);
  }
  return applySafeFormat(out);
}
