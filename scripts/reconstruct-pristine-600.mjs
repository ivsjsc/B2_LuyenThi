import fs from 'node:fs';

const rawBaseline = JSON.parse(fs.readFileSync('backup_baseline/questions.baseline.json', 'utf8'));
const baseline = rawBaseline.questions || rawBaseline;

// 1. Fix known OCR typo questions where baseline options or question had minor OCR misreads or leaks
const fixes = {
  10: {
    options: [
      'Phương tiện giao thông cơ giới đường bộ.',
      'Phương tiện giao thông thô sơ đường bộ và xe máy chuyên dùng.',
      'Cả ý 1 và ý 2.'
    ]
  },
  54: {
    options: ['19 tuổi.', '21 tuổi.', '20 tuổi.']
  },
  55: {
    options: ['16 tuổi.', '18 tuổi.', '17 tuổi.']
  },
  61: {
    options: [
      'Xe mô tô có dung tích xi-lanh từ 50 cm3 đến dưới 175 cm3.',
      'Xe mô tô ba bánh dành cho người khuyết tật.',
      'Cả ý 1 và ý 2.'
    ]
  },
  64: {
    options: [
      'Ô tô số tự động chở người đến 9 chỗ ngồi, kể cả chỗ ngồi cho người lái xe; ô tô tải, kể cả ô tô tải chuyên dùng số tự động có trọng tải thiết kế dưới 3.500 kg; ô tô dùng cho người khuyết tật. Không được hành nghề lái xe.',
      'Ô tô số tự động chở người đến 9 chỗ ngồi, kể cả chỗ ngồi cho người lái xe; ô tô tải, kể cả ô tô tải chuyên dùng số tự động có trọng tải thiết kế dưới 3.500 kg; ô tô dùng cho người khuyết tật. Được hành nghề lái xe kinh doanh vận tải.',
      'Ô tô chở người đến 9 chỗ ngồi, kể cả chỗ ngồi cho người lái xe; ô tô tải, kể cả ô tô tải chuyên dùng có trọng tải thiết kế dưới 3.500 kg; ô tô dùng cho người khuyết tật.'
    ],
    correctIndex: 0
  },
  65: {
    options: [
      'Ô tô chở người đến 9 chỗ ngồi, kể cả chỗ ngồi cho người lái xe; ô tô tải, kể cả ô tô tải chuyên dùng có trọng tải thiết kế dưới 3.500 kg; máy kéo kéo một rơ moóc có trọng tải thiết kế dưới 3.500 kg. Được hành nghề lái xe.',
      'Ô tô chở người đến 9 chỗ ngồi, kể cả chỗ ngồi cho người lái xe; ô tô tải, kể cả ô tô tải chuyên dùng có trọng tải thiết kế dưới 3.500 kg; máy kéo kéo một rơ moóc có trọng tải thiết kế dưới 3.500 kg. Không hành nghề lái xe.',
      'Ô tô số tự động chở người đến 9 chỗ ngồi, kể cả chỗ ngồi cho người lái xe; ô tô tải, kể cả ô tô tải chuyên dùng số tự động có trọng tải thiết kế trên 3.500 kg; ô tô dùng cho người khuyết tật.'
    ],
    correctIndex: 1
  },
  124: {
    options: ['50 km/h.', '40 km/h.', '60 km/h.']
  },
  125: {
    options: ['60 km/h.', '50 km/h.', '40 km/h.']
  },
  126: {
    options: ['60 km/h.', '50 km/h.', '40 km/h.']
  },
  127: {
    options: [
      'Ô tô con, ô tô tải, ô tô chở người trên 30 chỗ.',
      'Xe gắn máy, xe máy chuyên dùng.',
      'Cả ý 1 và ý 2.'
    ]
  },
  128: {
    options: [
      'Ô tô con, ô tô tải, ô tô chở người trên 30 chỗ.',
      'Xe gắn máy, xe máy chuyên dùng.',
      'Cả ý 1 và ý 2.'
    ]
  },
  129: {
    options: [
      'Ô tô chở người trên 30 chỗ (trừ ô tô buýt), ô tô tải có trọng tải trên 3.500 kg.',
      'Xe ô tô con, xe ô tô chở người đến 30 chỗ (trừ ô tô buýt), ô tô tải có trọng tải đến 3.500 kg.',
      'Ô tô buýt, ô tô đầu kéo kéo sơ mi rơ moóc, ô tô chuyên dùng, xe mô tô.'
    ],
    correctIndex: 1
  },
  130: {
    options: [
      'Ô tô buýt; ô tô đầu kéo kéo sơ mi rơ moóc; ô tô chuyên dùng; xe mô tô.',
      'Ô tô chở người trên 30 chỗ (trừ ô tô buýt), ô tô tải có trọng tải trên 3.500 kg (trừ ô tô xi téc).',
      'Ô tô kéo rơ moóc, ô tô kéo xe khác, xe gắn máy.',
      'Xe ô tô con, xe ô tô chở người đến 30 chỗ (trừ ô tô buýt), ô tô tải có trọng tải đến 3.500 kg.'
    ],
    correctIndex: 1
  },
  131: {
    options: [
      'Ô tô buýt; ô tô đầu kéo kéo sơ mi rơ moóc; xe mô tô; ô tô chuyên dùng (trừ ô tô trộn vữa, ô tô trộn bê tông);',
      'Ô tô kéo rơ moóc, ô tô kéo xe khác, xe gắn máy.',
      'Ô tô chở người trên 30 chỗ (trừ ô tô buýt), ô tô tải có trọng tải trên 3.500 kg.',
      'Xe ô tô con, xe ô tô chở người đến 30 chỗ (trừ ô tô buýt), ô tô tải có trọng tải đến 3.500 kg.'
    ],
    correctIndex: 0
  },
  132: {
    options: [
      'Ô tô kéo rơ moóc, ô tô kéo xe khác, ô tô trộn vữa, ô tô trộn bê tông, ô tô xi téc.',
      'Ô tô chở người trên 30 chỗ (trừ ô tô buýt), ô tô tải có trọng tải trên 3.500 kg.',
      'Xe ô tô con, xe ô tô chở người đến 30 chỗ (trừ xe buýt), ô tô tải có trọng tải nhỏ hơn hoặc bằng 3.500 kg.'
    ],
    correctIndex: 0
  },
  133: {
    options: [
      'Ô tô kéo rơ moóc, ô tô kéo xe khác, xe gắn máy.',
      'Ô tô chở người trên 30 chỗ (trừ ô tô buýt), ô tô tải có trọng tải trên 3.500 kg.',
      'Xe ô tô con, xe ô tô chở người đến 30 chỗ (trừ xe buýt), ô tô tải có trọng tải nhỏ hơn hoặc bằng 3.500 kg.'
    ],
    correctIndex: 2
  },
  134: {
    options: [
      'Ô tô kéo rơ moóc, ô tô kéo xe khác, xe gắn máy.',
      'Ô tô chở người trên 30 chỗ (trừ ô tô buýt), ô tô tải có trọng tải trên 3.500 kg (trừ ô tô xi téc).',
      'Xe ô tô con, xe ô tô chở người đến 30 chỗ (trừ xe buýt), ô tô tải có trọng tải nhỏ hơn hoặc bằng 3.500 kg.'
    ],
    correctIndex: 1
  },
  135: {
    options: [
      'Ô tô kéo rơ moóc, ô tô kéo xe khác, xe gắn máy.',
      'Ô tô chở người trên 30 chỗ trừ ô tô buýt, ô tô tải có trọng tải trên 3.500 kg.',
      'Ô tô buýt, ô tô đầu kéo kéo sơ mi rơ moóc, xe mô tô, ô tô chuyên dùng trừ ô tô trộn vữa, ô tô trộn bê tông.'
    ],
    correctIndex: 2
  },
  136: {
    options: [
      'Ô tô kéo rơ moóc, ô tô kéo xe khác, xe gắn máy.',
      'Ô tô chở người trên 30 chỗ (trừ ô tô buýt), ô tô tải có trọng tải trên 3.500 kg.',
      'Ô tô kéo rơ moóc, ô tô kéo xe khác, ô tô trộn vữa, ô tô trộn bê tông, ô tô xi téc.'
    ],
    correctIndex: 2
  },
  137: {
    options: ['35m.', '55m.', '70m.']
  },
  138: {
    options: ['35m.', '55m.', '70m.']
  },
  139: {
    options: ['55m.', '70m.', '100m.']
  },
  140: {
    options: ['60m.', '80m.', '100m.']
  },
  162: {
    question: 'Khi người lái xe ô tô dừng, đỗ sát theo lề đường, hè phố phía bên phải theo chiều đi của mình, bánh xe gần nhất không được cách xa lề đường, hè phố quá bao nhiêu mét trong các trường hợp dưới đây để không gây cản trở, nguy hiểm cho giao thông?',
    options: ['0,25 mét.', '0,3 mét.', '0,4 mét.', '0,5 mét.'],
    correctIndex: 0
  },
  174: {
    options: [
      'Tự ý thay đổi vị trí đón, trả khách theo hợp đồng vận chuyển hoặc đón thêm người ngoài danh sách hành khách đã ký.',
      'Từ chối vận chuyển trước khi phương tiện rời bến, rời vị trí đón trả khách theo hợp đồng vận chuyển những người đã có vé hoặc người trong danh sách hợp đồng có hành vi gây rối trật tự công cộng, gây cản trở công việc kinh doanh vận tải, ảnh hưởng đến sức khỏe, tài sản của người khác, gian lận vé hoặc hành khách đang bị dịch bệnh nguy hiểm.',
      'Cả ý 1 và ý 2.'
    ],
    correctIndex: 1
  },
  213: {
    options: [
      'Bấm còi liên tục thúc giục các phương tiện phía trước nhường đường.',
      'Đi lên vỉa hè, tận dụng mọi khoảng trống để nhanh chóng thoát khỏi nơi ùn tắc.',
      'Lấn sang làn đường bên trái cố gắng vượt lên xe khác.',
      'Tất cả các ý nêu trên.'
    ]
  },
  242: {
    options: [
      'Quan sát tình hình giao thông phía sau, mở hé cánh cửa, nếu đảm bảo an toàn thì mở cửa ở mức cần thiết để xuống xe ô tô.',
      'Mở cánh cửa và quan sát tình hình giao thông phía trước, nếu đảm bảo an toàn thì mở cửa ở mức cần thiết để xuống xe ô tô.',
      'Mở cánh cửa hết hành trình và nhanh chóng ra khỏi xe ô tô.'
    ],
    correctIndex: 0
  },
  259: {
    options: [
      'Bật đèn cảnh báo sự cố, di chuyển phương tiện đến vị trí sát lề đường.',
      'Sử dụng các thiết bị cảnh báo như chóp nón, biển báo, đèn chớp... đặt phía sau xe để cảnh báo các phương tiện.',
      'Gọi số điện thoại khẩn cấp của đường cao tốc để được hỗ trợ nếu xe gặp sự cố, tai nạn, hoặc các trường hợp khẩn cấp không thể di chuyển bình thường.',
      'Tất cả các ý nêu trên.'
    ]
  },
  269: {
    options: [
      'Đứng thẳng trên giá gác chân lái sau đó hơi gập đầu gối và khuỷu tay, đi chậm để không nảy quá mạnh.',
      'Ngồi lùi lại phía sau, tăng ga vượt nhanh qua đoạn đường xóc.',
      'Ngồi lệch sang bên trái hoặc bên phải để lấy thăng bằng qua đoạn đường gồ ghề.'
    ]
  },
  275: {
    options: [
      'Đủ số lượng, đủ áp suất, đúng cỡ lốp của nhà sản xuất hoặc tài liệu kỹ thuật quy định; lốp bánh dẫn hướng hai bên cùng kiểu hoa lốp, chiều cao hoa lốp đồng đều; không sử dụng lốp đắp; lốp không mòn đến dấu chỉ báo độ mòn của nhà sản xuất, không nứt, vỡ, phồng rộp làm hở lớp sợi mành.',
      'Vành, đĩa vành đúng kiểu loại, không rạn, nứt, cong vênh; bánh xe quay trơn, không bị bó kẹt hoặc cọ sát vào phần khác; moay ơ không bị rơ; lắp đặt chắc chắn, đủ các chi tiết kẹp chặt và phòng lỏng.',
      'Cả ý 1 và ý 2.'
    ]
  },
  339: {
    options: [
      'Tốc độ tối đa cho phép về ban đêm cho các phương tiện là 70 km/h.',
      'Tốc độ tối thiểu cho phép về ban đêm cho các phương tiện là 70 km/h.'
    ]
  },
  382: {
    options: ['Biển 1.', 'Biển 2.', 'Biển 3.'],
    correctIndex: 1
  },
  391: {
    options: ['Biển 1.', 'Biển 2.', 'Biển 3.'],
    correctIndex: 0
  },
  405: {
    options: ['Biển 1.', 'Biển 2.', 'Biển 3.'],
    correctIndex: 1
  },
  410: {
    options: ['Biển 1.', 'Biển 2.', 'Biển 3.'],
    correctIndex: 1
  },
  491: {
    options: ['Xe con.', 'Xe tải.'],
    correctIndex: 0
  },
  493: {
    options: [
      'Xe con (A), xe cứu thương, xe con (B).',
      'Xe cứu thương, xe con (B), xe con (A).',
      'Xe con (B), xe con (A), xe cứu thương.'
    ],
    correctIndex: 0
  },
  516: {
    options: ['Xe khách.', 'Xe tải.'],
    correctIndex: 1
  },
  517: {
    options: ['Xe con.', 'Xe mô tô.'],
    correctIndex: 1
  }
};

const processed = baseline.map((q) => {
  const item = { ...q };
  if (fixes[item.number]) {
    Object.assign(item, fixes[item.number]);
  }
  return item;
});

fs.writeFileSync('data/questions.json', JSON.stringify(processed, null, 2), 'utf8');
console.log('Successfully wrote 600 pristine questions into data/questions.json');
