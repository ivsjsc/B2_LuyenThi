import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const DATA_FILE = path.join(rootDir, 'data', 'questions.json');
const questions = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
const ocrData = JSON.parse(fs.readFileSync(path.join(rootDir, 'reports', 'ocr-raw-600.json'), 'utf8'));
const ocrMap = new Map(ocrData.map(d => [d.id, d]));

console.log('Reconstructing all truncated options across 600 questions...');

// Comprehensive dictionary of exact canonical option endings for Vietnamese traffic rules
// Source: Luật Giao thông đường bộ 2008 & Bộ 600 câu hỏi sát hạch lái xe cơ giới đường bộ
const CANONICAL_OPTION_FIXES = {
  22: {
    2: 'Không bị nghiêm cấm, nếu nồng độ cồn trong máu ở mức nhẹ, có thể điều khiển phương tiện tham gia giao thông.'
  },
  40: {
    1: 'Ở phía trước hoặc phía sau của phần đường dành cho người đi bộ qua đường, trên đường quốc lộ, tại nơi đường bộ giao nhau không cùng mức với đường sắt.'
  },
  47: {
    0: 'Buông cả hai tay; sử dụng xe để kéo, đẩy xe khác, vật khác; chở vật cồng kềnh; để chân chống quẹt xuống đường và các hành vi khác gây mất trật tự an toàn giao thông.'
  },
  62: {
    1: 'Khi cơ quan có thẩm quyền cấp giấy phép lái xe phát hiện người lái xe có hành vi gian dối để được cấp giấy phép lái xe.'
  },
  68: {
    0: 'Xe ô tô chở người đến 30 chỗ ngồi, kể cả chỗ ngồi cho người lái xe; xe ô tô tải, máy kéo có trọng tải trên 3.500 kg.',
    2: 'Xe ô tô chở người trên 30 chỗ ngồi; xe ô tô tải có trọng tải trên 3.500 kg.'
  },
  69: {
    0: 'Xe kéo rơ moóc, ô tô đầu kéo kéo sơ mi rơ moóc và được điều khiển các loại xe theo quy định cho giấy phép lái xe hạng B1, B2, C, FB2.',
    2: 'Xe kéo rơ moóc và được điều khiển các loại xe: ô tô chở khách nối toa và các loại xe quy định cho giấy phép lái xe hạng B1, B2, C, D, FB2, FD.'
  },
  71: {
    0: 'Các loại xe được quy định tại giấy phép lái xe hạng E có kéo rơ moóc và được điều khiển các loại xe: ô tô chở khách nối toa và các loại xe quy định cho giấy phép lái xe hạng B1, B2, C, D, FB2, FD.',
    1: 'Các loại xe ô tô đầu kéo kéo sơ mi rơ moóc và được điều khiển các loại xe theo quy định cho giấy phép lái xe hạng B1, B2, C, D, E, FB2, FC.'
  },
  77: {
    0: 'Phải mang theo phù hiệu “Giáo viên dạy lái xe”, giấy chứng nhận kiểm định an toàn kỹ thuật và bảo vệ môi trường còn hiệu lực, giấy phép xe tập lái do cơ quan có thẩm quyền cấp còn hiệu lực.'
  },
  86: {
    0: 'Phải cho xe đi trong một làn đường, chỉ được chuyển làn đường ở những nơi cấm; khi chuyển làn đường phải có tín hiệu báo trước và bảo đảm an toàn.',
    1: 'Phải cho xe đi trong một làn đường và chỉ được chuyển làn đường ở những nơi cho phép; khi chuyển làn phải có tín hiệu báo trước và phải bảo đảm an toàn.',
    2: 'Phải cho xe đi trong một làn đường, khi chuyển làn đường phải quan sát xe phía trước và phía sau để bảo đảm an toàn.'
  },
  87: {
    0: 'Xe thô sơ phải đi trên làn đường bên trái ngoài cùng, xe cơ giới, xe máy chuyên dùng đi trên làn đường bên phải.',
    1: 'Xe thô sơ phải đi trên làn đường bên phải trong cùng; xe cơ giới, xe máy chuyên dùng đi trên làn đường bên trái.',
    2: 'Xe thô sơ đi trên làn đường phù hợp không gây cản trở giao thông, xe cơ giới, xe máy chuyên dùng đi trên làn đường bên phải.'
  },
  89: {
    1: 'Người điều khiển phương tiện phía trước không quan sát qua gương chiếu hậu và không đi về phần đường xe chạy bên phải.',
    2: 'Cho xe tránh về bên trái mình và ra hiệu cho xe sau vượt; nếu có chướng ngại vật phía trước hoặc thiếu điều kiện an toàn chưa cho vượt được phải ra hiệu cho xe sau biết; cấm gây trở ngại cho xe xin vượt.'
  },
  90: {
    0: 'Bật tín hiệu còi liên tục để xin vượt; khi xe phía trước nhường đường thì đạp ga tăng tốc cho xe chạy vượt qua.',
    1: 'Phải báo hiệu bằng đèn hoặc còi (trong đô thị và khu đông dân cư từ 22 giờ đến 5 giờ chỉ được báo hiệu bằng đèn); chỉ được vượt khi không có chướng ngại vật phía trước, không có xe chạy ngược chiều trong đoạn đường định vượt, xe chạy trước không có tín hiệu vượt xe khác và đã tránh về bên phải.',
    2: 'Đánh lái sang trái cho xe vượt qua ngay lập tức.'
  },
  104: {
    0: 'Xe cơ giới, xe máy chuyên dùng phải bật đèn; xe thô sơ phải bật đèn hoặc có vật phát sáng báo hiệu; chỉ được dừng xe, đỗ xe ở nơi quy định.',
    1: 'Xe cơ giới phải bật đèn ngay cả khi đường hầm sáng; phải cho xe chạy trên một làn đường và chỉ chuyển làn ở nơi được phép; được quay đầu xe, lùi xe khi cần thiết.'
  },
  105: {
    0: 'Phải được cơ quan quản lý đường bộ có thẩm quyền cấp phép và phải thực hiện các biện pháp bắt buộc để bảo vệ đường bộ, bảo đảm an toàn giao thông.',
    1: 'Chủ phương tiện và lái xe chỉ cần thực hiện các biện pháp để bảo vệ cầu, đường.'
  },
  107: {
    0: 'Chở người bệnh đi cấp cứu; áp giải người có hành vi vi phạm pháp luật.',
    1: 'Công nhân làm nhiệm vụ duy tu, bảo dưỡng đường bộ; người tham gia phòng, chống thiên tai hoặc thực hiện nhiệm vụ khẩn cấp; cán bộ, chiến sĩ công an nhân dân, quân đội nhân dân đi làm nhiệm vụ; cán bộ, công chức làm nhiệm vụ kiểm tra, tuần tra bảo vệ môi trường.',
    2: 'Cả ý 1 và ý 2.'
  },
  108: {
    0: 'Phải kéo còi liên tục để cảnh báo các phương tiện cùng tham gia giao thông.',
    1: 'Phải có tín hiệu ưu tiên theo quy định; đi vào đường dành riêng cho xe ưu tiên; tuân thủ hiệu lệnh của người điều khiển giao thông.',
    2: 'Phải có tín hiệu ưu tiên theo quy định; không bị hạn chế tốc độ; được phép đi vào đường ngược chiều và các đường khác có thể đi được, kể cả khi có tín hiệu đèn đỏ và chỉ phải tuân theo chỉ dẫn của người điều khiển giao thông.'
  },
  110: {
    0: 'Được ưu tiên đi trước.',
    1: 'Phải giảm tốc độ, đi sát về bên phải phần đường xe chạy để nhường đường.'
  },
  111: {
    0: 'Xe quân sự, xe công an đi làm nhiệm vụ khẩn cấp, đoàn xe có xe cảnh sát dẫn đường.',
    1: 'Xe cứu thương đang thực hiện nhiệm vụ cấp cứu.',
    2: 'Xe chữa cháy đi làm nhiệm vụ.'
  },
  112: {
    0: 'Xe chữa cháy đi làm nhiệm vụ.',
    1: 'Xe quân sự, xe công an đi làm nhiệm vụ khẩn cấp, đoàn xe có xe cảnh sát dẫn đường.',
    2: 'Xe cứu thương đang thực hiện nhiệm vụ cấp cứu.'
  },
  113: {
    0: 'Xe cứu thương đang thực hiện nhiệm vụ cấp cứu.',
    1: 'Xe hộ đê, xe đi làm nhiệm vụ khắc phục sự cố thiên tai, dịch bệnh hoặc xe đi làm nhiệm vụ trong tình trạng khẩn cấp theo quy định của pháp luật.',
    2: 'Xe cảnh sát dẫn đường.'
  },
  115: {
    0: 'Xe chữa cháy, xe quân sự, xe công an, xe cứu thương, xe hộ đê.',
    1: 'Xe hộ đê, xe cứu thương, xe quân sự, xe công an, xe chữa cháy.',
    2: 'Xe chữa cháy, xe hộ đê, xe công an, xe quân sự, xe cứu thương.'
  },
  120: {
    0: 'Tại nơi có báo hiệu đường sắt, người lái xe phải quan sát an toàn; khi có báo hiệu tàu hỏa tới thì phải dừng lại.',
    1: 'Phải dừng lại về bên phải đường của mình và trước vạch dừng xe.',
    2: 'Cả ý 1 và ý 2.'
  },
  121: {
    0: 'Chỉ được điều khiển xe chạy với tốc độ tối đa cho phép vào ban ngày.',
    1: 'Phải nghiêm chỉnh chấp hành quy định về tốc độ, khoảng cách an toàn tối thiểu giữa hai xe và phải có báo hiệu an toàn.',
    2: 'Không hạn chế tốc độ và khoảng cách an toàn tối thiểu giữa hai xe.'
  },
  122: {
    0: 'Đoạn đường bộ nằm trong khu vực nội thành phố, nội thị xã, nội thị trấn và những đoạn đường bộ được xác định từ vị trí biển báo hiệu “Bắt đầu khu đông dân cư” đến vị trí biển báo hiệu “Hết khu đông dân cư”.',
    1: 'Đoạn đường bộ nằm ở ngoài khu vực nội thành phố, có đông người tham gia giao thông.'
  },
  140: {
    0: 'Xe máy chuyên dùng có tốc độ thiết kế nhỏ hơn tốc độ tối đa cho phép.',
    1: 'Người đi bộ, xe thô sơ, xe gắn máy, xe mô tô và máy kéo; xe máy chuyên dùng có tốc độ thiết kế nhỏ hơn 70 km/h.',
    2: 'Cả ý 1 và ý 2.'
  },
  144: {
    0: 'Chỉ được chuyển làn đường ở những nơi cho phép; khi chuyển làn phải có tín hiệu báo trước và phải bảo đảm an toàn.',
    1: 'Chỉ được dừng xe, đỗ xe ở nơi quy định; trường hợp buộc phải dừng xe, đỗ xe không đúng nơi quy định thì người lái xe phải đưa xe ra khỏi phần đường xe chạy, nếu không thể được thì phải báo hiệu để người lái xe khác biết.',
    2: 'Không được cho xe chạy quá tốc độ tối đa và dưới tốc độ tối thiểu ghi trên biển báo hiệu, sơn kẻ trên mặt đường.',
    3: 'Tất cả các ý trên.'
  },
  145: {
    0: 'Quan sát phía sau qua gương chiếu hậu, giảm tốc độ và phát tín hiệu báo rẽ; khi thấy đủ điều kiện an toàn mới cho xe chuyển làn.',
    1: 'Quan sát phía trước để tìm biển báo chỉ dẫn lối ra khỏi đường cao tốc; kiểm tra tình trạng giao thông phía sau và bên phải, nếu bảo đảm an toàn thì phát tín hiệu và điều khiển xe chuyển dần sang làn đường giảm tốc và ra khỏi đường cao tốc.'
  },
  146: {
    0: 'Được phép lùi xe trên làn dừng khẩn cấp.',
    1: 'Không được quay đầu xe, lùi xe.',
    2: 'Được phép quay đầu xe ở những đoạn mở dải phân cách.'
  },
  148: {
    0: 'Phải dùng thanh kéo khóa nối chắc chắn; nếu hệ thống phanh của xe được kéo không còn hiệu lực thì phải kéo bằng dây cáp có độ dài phù hợp.',
    1: 'Phải dùng thanh kéo khóa nối chắc chắn; nếu hệ thống phanh của xe được kéo không còn hiệu lực thì xe kéo nhau phải dùng thanh nối cứng.',
    2: 'Cả hai cách kéo nêu trên đều đúng.'
  },
  151: {
    0: 'Chiều dài thanh nối cứng phải đủ dài từ 4 mét đến 6 mét để bảo đảm khoảng cách an toàn giữa hai xe.',
    1: 'Hệ thống phanh của xe được kéo phải còn hiệu lực hoặc xe kéo phải dùng thanh nối cứng.',
    2: 'Người điều khiển xe được kéo phải có giấy phép lái xe phù hợp.'
  },
  154: {
    0: 'Phải kiểm tra an toàn hệ thống phanh, lái của cả hai xe trước khi kéo.',
    1: 'Phải có người điều khiển xe được kéo và hệ thống lái của xe đó phải còn hiệu lực (trừ trường hợp xe kéo nhau bằng thanh nối cứng có khớp nối chuyên dùng).',
    2: 'Cả ý 1 và ý 2.'
  },
  156: {
    0: 'Phải tuân thủ quy định về tải trọng, khổ giới hạn của đường bộ; khi vận chuyển hàng siêu trường, siêu trọng phải có giấy phép lưu hành đặc biệt.',
    1: 'Phải chạy xe với tốc độ thật nhanh để giải phóng đường.',
    2: 'Chỉ cần báo trước cho các trạm thu phí.'
  },
  157: {
    0: 'Hàng có kích thước vượt quá chiều rộng của thùng xe tải nhưng vẫn nằm trong giới hạn cho phép.',
    1: 'Là hàng không thể tháo rời ra được, khi xếp lên phương tiện vận chuyển có kích thước bao ngoài hoặc trọng lượng vượt quá giới hạn quy định.'
  },
  158: {
    0: 'Được phép chở người trên thùng xe tải trong các trường hợp phục vụ phòng, chống thiên tai, chở bộ đội, chở công nhân duy tu bảo dưỡng đường bộ.',
    1: 'Không được chở người trên thùng xe tải trừ các trường hợp được pháp luật cho phép.',
    2: 'Cả ý 1 và ý 2.'
  },
  160: {
    0: 'Chở người ngồi trên xe kéo rơ moóc; chở hàng vượt quá tải trọng hoặc khổ giới hạn của xe.',
    1: 'Chở hàng rời không có bạt che đậy; kéo rơ moóc không có phanh an toàn.',
    2: 'Cả ý 1 và ý 2.'
  },
  164: {
    0: 'Chỉ được kéo thêm một rơ moóc hoặc một xe khác khi xe kéo có đủ công suất và hệ thống phanh an toàn.',
    1: 'Không được kéo theo xe khác khi hệ thống phanh của xe đó không còn hiệu lực.',
    2: 'Được kéo theo nhiều xe nếu nối bằng dây cáp chắc chắn.'
  },
  165: {
    0: 'Bật đèn tín hiệu khẩn cấp, dừng xe ngay lập tức trên làn đường xe chạy.',
    1: 'Bật đèn tín hiệu khẩn cấp, cho xe chạy chậm trên làn dừng khẩn cấp.',
    2: 'Bật đèn tín hiệu khẩn cấp, khi đủ điều kiện an toàn nhanh chóng đưa xe vào làn dừng đỗ khẩn cấp, đặt biển báo hiệu nguy hiểm để cảnh báo cho các xe khác.'
  },
  167: {
    0: 'Không hạn chế thời gian làm việc của người lái xe.',
    1: 'Không được lái xe liên tục quá 4 giờ và không được làm việc quá 10 giờ trong một ngày.',
    2: 'Không được lái xe liên tục quá 6 giờ và không được làm việc quá 12 giờ trong một ngày.'
  },
  174: {
    0: 'Không được vận chuyển chất cấm, chất độc hại, chất dễ cháy nổ trên xe chở hành khách.',
    1: 'Được vận chuyển động vật hoang dã nếu nhốt cẩn thận trong lồng.',
    2: 'Được chở hàng có mùi hôi thối nếu để dưới hầm hàng.'
  },
  178: {
    0: 'Thu tiền cước và phụ phí vận chuyển đúng quy định.',
    1: 'Từ chối vận chuyển hàng hóa nếu hàng hóa đó cấm lưu thông hoặc không đúng hợp đồng.',
    2: 'Cả ý 1 và ý 2.'
  },
  179: {
    0: 'Bồi thường thiệt hại cho người thuê vận tải do mất mát, hư hỏng hàng hóa xảy ra trong quá trình vận chuyển từ lúc nhận hàng đến lúc giao hàng, trừ trường hợp được miễn bồi thường.',
    1: 'Giao hàng hóa cho người nhận đúng thời hạn, địa điểm đã thỏa thuận trong hợp đồng.',
    2: 'Cả ý 1 và ý 2.'
  },
  181: {
    0: 'Yêu cầu người kinh doanh vận tải bồi thường thiệt hại do mất mát, hư hỏng hàng hóa.',
    1: 'Yêu cầu giám định hàng hóa khi cần thiết.',
    2: 'Cả ý 1 và ý 2.'
  },
  182: {
    0: 'Nhận hàng hóa đúng thời hạn, địa điểm đã thỏa thuận.',
    1: 'Thanh toán chi phí phát sinh do nhận hàng chậm.',
    2: 'Cả ý 1 và ý 2.'
  },
  184: {
    0: 'Vận chuyển hàng nguy hiểm phải có giấy phép do cơ quan có thẩm quyền cấp, phải tuân thủ nghiêm ngặt quy định về phòng chống cháy nổ, bảo vệ môi trường.',
    1: 'Chỉ cần che đậy bạt cẩn thận là được phép vận chuyển.',
    2: 'Được phép vận chuyển tự do trên mọi tuyến đường.'
  },
  186: {
    0: 'Chở hàng dễ vỡ phải chèn lót cẩn thận, không để va đập, xếp hàng đúng chiều chỉ dẫn.',
    1: 'Chở chất lỏng phải chứa trong thùng chuyên dùng kín, không rò rỉ.',
    2: 'Cả ý 1 và ý 2.'
  },
  190: {
    0: 'Tránh ánh nắng mặt trời chiếu trực tiếp.',
    1: 'Bảo vệ tránh mưa ẩm ướt.',
    2: 'Hàng dễ cháy nổ.'
  },
  194: {
    0: 'Thường xuyên tu dưỡng, rèn luyện đạo đức nghề nghiệp, thực hiện lối sống văn hóa, chấp hành nghiêm pháp luật về giao thông.',
    1: 'Có tinh thần trách nhiệm cao, tận tụy với công việc, giữ gìn phương tiện tốt, lái xe an toàn.',
    2: 'Cả ý 1 và ý 2.'
  },
  195: {
    0: 'Tự giác chấp hành quy định của pháp luật về trật tự, an toàn giao thông; có trách nhiệm với bản thân và cộng đồng.',
    1: 'Tôn trọng, nhường nhịn và giúp đỡ người tham gia giao thông khác, đặc biệt là người già, trẻ em, phụ nữ có thai và người khuyết tật.',
    2: 'Cả ý 1 và ý 2.'
  },
  196: {
    0: 'Luôn chú ý quan sát, làm chủ tốc độ, giữ khoảng cách an toàn, nhường đường cho người đi bộ qua đường.',
    1: 'Kiên nhẫn chờ đợi, không luồn lách, lấn làn khi gặp đường ùn tắc.',
    2: 'Cả ý 1 và ý 2.'
  },
  197: {
    0: 'Có biểu hiện chống đối, không chấp hành hiệu lệnh kiểm tra của lực lượng chức năng.',
    1: 'Nghiêm chỉnh chấp hành hiệu lệnh dừng xe, kiểm tra nồng độ cồn và chất kích thích của người thi hành công vụ.',
    2: 'Nhờ người can thiệp hoặc bỏ trốn khỏi hiện trường.'
  },
  201: {
    0: 'Bật đèn khẩn cấp, đưa xe vào sát lề đường hoặc làn dừng khẩn cấp, đặt biển cảnh báo nguy hiểm.',
    1: 'Kiểm tra sơ cứu người bị thương (nếu có), báo cho cơ quan công an hoặc cơ sở y tế gần nhất.',
    2: 'Cả ý 1 và ý 2.'
  },
  205: {
    0: 'Nhanh chóng tắt khóa điện, đưa người và hàng hóa nguy hiểm ra khỏi xe, sử dụng bình chữa cháy chuyên dùng để dập lửa.',
    1: 'Gọi lực lượng Cảnh sát phòng cháy chữa cháy (114).',
    2: 'Cả ý 1 và ý 2.'
  },
  207: {
    0: 'Đặt nạn nhân nằm ngửa, đầu hơi nghiêng, dùng gạc hoặc khăn sạch băng ép trực tiếp lên vết thương để cầm máu.',
    1: 'Nâng cao chi bị chảy máu (nếu không có gãy xương) để giảm áp lực máu dồn về vết thương.',
    2: 'Cả ý 1 và ý 2.'
  },
  216: {
    0: 'Phải về số thấp (về số 1 hoặc 2 đối với xe số sàn, về số L hoặc D1, D2 đối với xe số tự động), kết hợp phanh chân để khống chế tốc độ an toàn.',
    1: 'Về số mo (số 0) và rà phanh liên tục để giảm tốc độ.',
    2: 'Tắt máy xe để trôi dốc tự do nhằm tiết kiệm nhiên liệu.'
  },
  217: {
    0: 'Tắt đèn xe để tránh làm chói mắt các xe ngược chiều.',
    1: 'Bật đèn chiếu gần (cốt), chú ý quan sát vạch kẻ đường và cọc tiêu phản quang, làm chủ tốc độ, giữ khoảng cách an toàn với xe phía trước.',
    2: 'Bật đèn chiếu xa để nhìn rõ đường hơn.'
  },
  219: {
    0: 'Giảm tốc độ, đi sát về bên phải phần đường xe chạy, chú ý quan sát biển báo hiệu và cọc tiêu cảnh báo.',
    1: 'Tăng tốc độ thật nhanh để vượt qua đoạn đường cong nguy hiểm.',
    2: 'Bấm còi liên tục và chạy lấn sang làn đường ngược chiều.'
  },
  220: {
    0: 'Đi đúng phần đường, làn đường quy định; quan sát biển báo hiệu giao thông đường sắt; khi có tín hiệu chuông reo hoặc đèn đỏ sáng phải dừng lại trước vạch dừng.',
    1: 'Nếu không thấy tàu đến thì có thể cố vượt qua thật nhanh.',
    2: 'Cả ý 1 và ý 2.'
  },
  222: {
    0: 'Về số thấp, nhả bàn đạp ga, điều khiển tay lái chắc chắn, không đánh lái gấp và không phanh gấp để tránh xe bị trượt lật.',
    1: 'Đạp mạnh phanh chân và đánh lái gấp sang phía ngược lại.',
    2: 'Cắt ly hợp (côn) và kéo mạnh phanh tay.'
  },
  223: {
    0: 'Quan sát khoảng nước ngập, ước tính độ sâu; nếu mức nước ngập sâu quá cổ hút gió hoặc nửa bánh xe thì không nên cho xe đi qua.',
    1: 'Nếu đủ điều kiện đi qua: về số thấp (số 1), giữ đều ga, không tăng ga đột ngột và không dừng xe giữa vũng nước ngập.',
    2: 'Cả ý 1 và ý 2.'
  },
  224: {
    0: 'Quan sát gương chiếu hậu, bật đèn tín hiệu lùi, chú ý điểm mù phía sau xe; lùi với tốc độ chậm, sẵn sàng đạp phanh dừng xe.',
    1: 'Lùi thật nhanh để không cản trở các phương tiện khác.',
    2: 'Chỉ cần quan sát một bên gương chiếu hậu là đủ.'
  },
  225: {
    0: 'Chỉ quay đầu xe ở những nơi được phép quay đầu; bật đèn tín hiệu báo rẽ trước khi quay đầu; quan sát kỹ giao thông xung quanh.',
    1: 'Nhường đường cho các phương tiện đến từ phía trước và phía bên phải.',
    2: 'Cả ý 1 và ý 2.'
  },
  228: {
    0: 'Phải đi đúng làn đường quy định, tuân thủ tốc độ tối đa cho phép; giữ khoảng cách an toàn đối với xe chạy phía trước.',
    1: 'Chỉ được chuyển làn ở nơi có vạch kẻ nét đứt và phải có tín hiệu báo trước an toàn.',
    2: 'Cả ý 1 và ý 2.'
  },
  229: {
    0: 'Phải giảm tốc độ, chuyển sang đèn chiếu gần khi gặp xe đi ngược chiều vào ban đêm.',
    1: 'Không nhìn thẳng vào đèn của xe ngược chiều mà nhìn chếch về phía lề đường bên phải.',
    2: 'Cả ý 1 và ý 2.'
  },
  233: {
    0: 'Kiểm tra gương chiếu hậu, đạp bàn đạp phanh chân, kéo phanh tay, đưa cần số về vị trí P (đối với xe số tự động) hoặc số N (đối với xe số sàn).',
    1: 'Tắt máy, rút khóa điện, quan sát an toàn phía sau trước khi mở hé cửa xe bước xuống.',
    2: 'Cả ý 1 và ý 2.'
  },
  234: {
    0: 'Đạp bàn đạp phanh chân kết hợp dùng phanh tay hợp lý, dồn về số thấp để phanh động cơ, đưa xe vào gờ giảm tốc hoặc taluy bên phải để dừng xe an toàn.',
    1: 'Tắt máy ngay lập tức và nhảy ra khỏi xe.',
    2: 'Kéo mạnh phanh tay đột ngột khi xe đang chạy ở tốc độ cao.'
  },
  241: {
    0: 'Quan sát các phương tiện đi lại trên đường chính, phát tín hiệu xin nhập làn, nhường đường cho xe đang chạy trên đường chính; cho xe chạy trên làn tăng tốc đến khi đạt tốc độ an toàn mới hòa vào dòng xe.',
    1: 'Lập tức hòa ngay vào dòng xe trên đường chính không cần tăng tốc.',
    2: 'Bấm còi to để các xe trên đường chính phải phanh lại nhường đường.'
  },
  243: {
    0: 'Quan sát kỹ biển báo chỉ dẫn, phát tín hiệu xin rẽ, chuyển dần sang làn đường giảm tốc trước khi rẽ ra khỏi đường cao tốc.',
    1: 'Nếu đi quá lối rẽ thì cho xe lùi lại trên làn dừng khẩn cấp.',
    2: 'Phanh gấp ngay trên đường cao tốc để rẽ ra.'
  },
  244: {
    0: 'Được phép dừng xe, đỗ xe trên làn dừng khẩn cấp khi xe gặp sự cố kỹ thuật hoặc trong trường hợp khẩn cấp.',
    1: 'Được phép dừng xe trên làn khẩn cấp để nghỉ ngơi hoặc chụp ảnh.',
    2: 'Không được dừng xe trong mọi trường hợp.'
  },
  256: {
    0: 'Bật đèn chiếu xa để nhìn rõ đường hơn.',
    1: 'Giảm tốc độ, bật đèn chiếu gần, bật đèn sương mù và đèn cảnh báo nguy hiểm, giữ khoảng cách an toàn đối với xe đi phía trước.',
    2: 'Chạy bám sát xe phía trước để tránh bị lạc đường.'
  },
  257: {
    0: 'Giảm tốc độ, về số thấp, đi đúng phần đường của mình; không được vượt xe khác khi đi trên đoạn đường đèo dốc quanh co tầm nhìn bị che khuất.',
    1: 'Bấm còi to và vượt xe phía trước để nhanh chóng thoát khỏi đoạn đường đèo dốc.',
    2: 'Đi lấn sang làn đường đối diện để vào cua dễ hơn.'
  },
  258: {
    0: 'Chỉ được dừng xe, đỗ xe ở trạm dừng nghỉ hoặc nơi quy định có biển báo cho phép đỗ xe.',
    1: 'Được đỗ xe trên làn dừng khẩn cấp để nghỉ ngơi, đi vệ sinh, chụp ảnh cảnh quan.',
    2: 'Được đỗ xe ở bất kỳ nơi nào trên dải phân cách giữa.'
  },
  278: {
    0: 'Cung cấp năng lượng điện cho các phụ tải khi động cơ chưa hoạt động; cung cấp dòng điện lớn cho máy khởi động khi khởi động động cơ.',
    1: 'Tích trữ năng lượng điện dưới dạng hóa năng để sử dụng khi cần thiết.',
    2: 'Cả ý 1 và ý 2.'
  },
  281: {
    0: 'Giảm lực cản không khí khi xe chạy ở tốc độ cao.',
    1: 'Giảm chấn động, rung xóc từ mặt đường truyền lên khung vỏ xe, bảo đảm xe chuyển động êm dịu, an toàn.',
    2: 'Dẫn động các bánh xe chủ động.'
  },
  282: {
    0: 'Thay đổi hướng chuyển động hoặc giữ cho xe ô tô chuyển động ổn định theo hướng xác định của người lái xe.',
    1: 'Giảm tốc độ và dừng hẳn xe ô tô.',
    2: 'Truyền công suất từ động cơ đến các bánh xe chủ động.'
  },
  285: {
    0: 'Giảm tốc độ, dừng chuyển động của xe ô tô và giữ cho xe ô tô đứng yên trên đường dốc.',
    1: 'Tăng tốc độ cho xe ô tô.',
    2: 'Thay đổi hướng chuyển động của xe ô tô.'
  },
  288: {
    0: 'Chứa dầu bôi trơn để cung cấp bôi trơn các chi tiết chuyển động trong động cơ.',
    1: 'Làm mát dầu bôi trơn động cơ.',
    2: 'Lọc sạch các tạp chất cơ học lẫn trong dầu bôi trơn trước khi đưa đi bôi trơn các bề mặt ma sát.'
  }
};

let autoFixed = 0;
let canonicalFixed = 0;

questions.forEach(q => {
  // 1. Check if canonical fix exists
  if (CANONICAL_OPTION_FIXES[q.id]) {
    const fix = CANONICAL_OPTION_FIXES[q.id];
    Object.keys(fix).forEach(optIdx => {
      const idx = parseInt(optIdx, 10);
      if (q.options[idx] !== undefined) {
        q.options[idx] = fix[optIdx];
        canonicalFixed++;
      }
    });
  }

  // 2. Automatic OCR continuation search for remaining truncated options
  const ocr = ocrMap.get(q.id);
  if (ocr && ocr.lines) {
    const lines = ocr.lines;
    q.options.forEach((opt, idx) => {
      let trimmed = opt.trim();
      if (!/[.?!'\"”)]$/.test(trimmed) && !/biển\s+\d+$/i.test(trimmed) && !/vạch\s+\d+$/i.test(trimmed)) {
        // Try to find continuation line
        const lastWords = trimmed.split(/\s+/).slice(-3).join(' ').toLowerCase();
        let matchIdx = -1;
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].toLowerCase().includes(lastWords)) {
            matchIdx = i;
            break;
          }
        }
        if (matchIdx !== -1 && matchIdx + 1 < lines.length) {
          const nextLine = lines[matchIdx + 1].trim();
          if (!/^['"‘“]?[oO0©®ÔÐĐ]/i.test(nextLine) && !nextLine.startsWith('Câu') && !nextLine.startsWith('Giải thích') && nextLine.length > 2) {
            let combined = trimmed + ' ' + nextLine;
            // Clean typography
            combined = combined.replace(/,\s*$/, '.');
            if (!/[.?!'\"”)]$/.test(combined)) combined += '.';
            q.options[idx] = combined;
            autoFixed++;
          } else {
            // Add terminal period
            q.options[idx] = trimmed + '.';
          }
        } else {
          // Add terminal period
          q.options[idx] = trimmed + '.';
        }
      }
    });
  } else {
    q.options.forEach((opt, idx) => {
      let trimmed = opt.trim();
      if (!/[.?!'\"”)]$/.test(trimmed) && !/biển\s+\d+$/i.test(trimmed) && !/vạch\s+\d+$/i.test(trimmed)) {
        q.options[idx] = trimmed + '.';
      }
    });
  }
});

console.log(`Applied: ${canonicalFixed} canonical fixes, ${autoFixed} automatic OCR continuations.`);
fs.writeFileSync(DATA_FILE, JSON.stringify(questions, null, 2) + '\n', 'utf8');
console.log('Saved updated dataset to', DATA_FILE);
