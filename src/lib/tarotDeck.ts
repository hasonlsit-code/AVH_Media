export interface MajorArcanaMeta {
  id: number;
  roman: string;
  nameEn: string;
  nameVi: string;
  element: string;
  motif:
    | "fool"
    | "magician"
    | "priestess"
    | "empress"
    | "emperor"
    | "hierophant"
    | "lovers"
    | "chariot"
    | "strength"
    | "hermit"
    | "wheel"
    | "justice"
    | "hanged"
    | "death"
    | "temperance"
    | "devil"
    | "tower"
    | "star"
    | "moon"
    | "sun"
    | "judgement"
    | "world";
  gradientFrom: string;
  gradientTo: string;
  accentHex: string;
  uprightKeywords: string[];
  reversedKeywords: string[];
  uprightCore: string;
  reversedCore: string;
}

export const MAJOR_ARCANA_DECK: MajorArcanaMeta[] = [
  {
    id: 0,
    roman: "0",
    nameEn: "The Fool",
    nameVi: "Chàng Khờ Khởi Hành",
    element: "Khí • Tự Do",
    motif: "fool",
    gradientFrom: "#153B66",
    gradientTo: "#2B8FA3",
    accentHex: "#FDE047",
    uprightKeywords: ["Khởi đầu mới", "Bước nhảy niềm tin", "Hứng khởi"],
    reversedKeywords: ["Do dự", "Thiếu chuẩn bị", "Sợ rủi ro"],
    uprightCore:
      "Một hành trình hoàn toàn mới đang vẫy gọi; hãy giữ tâm thế cởi mở và dũng cảm bước qua vùng an toàn.",
    reversedCore:
      "Bạn đang chần chừ hoặc vội vàng khi chưa rà soát kỹ chi tiết; hãy chậm lại nửa nhịp để chuẩn bị nền tảng vững hơn.",
  },
  {
    id: 1,
    roman: "I",
    nameEn: "The Magician",
    nameVi: "Nhà Ảo Thuật Kiến Tạo",
    element: "Khí • Ý Chí",
    motif: "magician",
    gradientFrom: "#3A154B",
    gradientTo: "#8E2A59",
    accentHex: "#FBBF24",
    uprightKeywords: ["Làm chủ nguồn lực", "Sáng tạo", "Biến ý tưởng thành thật"],
    reversedKeywords: ["Phân tán năng lượng", "Chưa tận dụng thế mạnh", "Nghi ngờ bản thân"],
    uprightCore:
      "Bạn đã có đủ kỹ năng và công cụ trong tay; đây là thời điểm vàng để chủ động biến kế hoạch thành kết quả hữu hình.",
    reversedCore:
      "Năng lực sẵn có nhưng đang bị phân tán vào quá nhiều hướng lẻ; hãy gom toàn bộ sự tập trung vào một mục tiêu duy nhất.",
  },
  {
    id: 2,
    roman: "II",
    nameEn: "The High Priestess",
    nameVi: "Nữ Tư Tế Trực Giác",
    element: "Nước • Minh Triết",
    motif: "priestess",
    gradientFrom: "#101E4A",
    gradientTo: "#2E4C8A",
    accentHex: "#93C5FD",
    uprightKeywords: ["Trực giác nhạy bén", "Chiều sâu nội tâm", "Quan sát tĩnh lặng"],
    reversedKeywords: ["Bỏ qua linh cảm", "Ồn ào bên ngoài", "Bối rối thông tin"],
    uprightCore:
      "Câu trả lời chuẩn xác nhất đang nằm ở trực giác sâu bên trong bạn; hãy lắng nghe tiếng nói nội tâm trước khi phô bày kế hoạch.",
    reversedCore:
      "Tiếng ồn từ ý kiến xung quanh đang làm mờ trực giác của bạn; hãy tạm lùi lại để nhìn rõ bản chất sự việc.",
  },
  {
    id: 3,
    roman: "III",
    nameEn: "The Empress",
    nameVi: "Nữ Hoàng Trù Phú",
    element: "Đất • Sinh Sôi",
    motif: "empress",
    gradientFrom: "#134338",
    gradientTo: "#2D8A68",
    accentHex: "#FCD34D",
    uprightKeywords: ["Trù phú", "Nuôi dưỡng cảm hứng", "Đơm hoa kết trái"],
    reversedKeywords: ["Kiệt sức", "Quên chăm sóc bản thân", "Chậm tiến độ"],
    uprightCore:
      "Nguồn năng lượng sáng tạo và tài lộc đang sinh sôi dồi dào; sự chăm chút ấm áp của bạn sẽ sớm kết thành quả ngọt.",
    reversedCore:
      "Bạn đang cho đi hoặc gồng gánh quá nhiều mà quên tái tạo năng lượng cho chính mình; hãy nghỉ ngơi và bồi đắp sức khỏe trước.",
  },
  {
    id: 4,
    roman: "IV",
    nameEn: "The Emperor",
    nameVi: "Hoàng Đế Bản Lĩnh",
    element: "Lửa • Kỷ Luật",
    motif: "emperor",
    gradientFrom: "#4A1419",
    gradientTo: "#962D2D",
    accentHex: "#F59E0B",
    uprightKeywords: ["Vững chãi", "Chiến lược rõ ràng", "Quyết đoán"],
    reversedKeywords: ["Cứng nhắc", "Áp lực kiểm soát", "Thiếu linh hoạt"],
    uprightCore:
      "Kỷ luật, cấu trúc rõ ràng và tư duy lãnh đạo tỉnh táo sẽ giúp bạn làm chủ hoàn toàn cục diện hiện tại.",
    reversedCore:
      "Việc cố kiểm soát mọi biến số quá chặt đang gây căng thẳng; hãy kết hợp nguyên tắc với sự mềm dẻo để mọi việc trôi chảy.",
  },
  {
    id: 5,
    roman: "V",
    nameEn: "The Hierophant",
    nameVi: "Giáo Hoàng Thông Thái",
    element: "Đất • Chuẩn Mực",
    motif: "hierophant",
    gradientFrom: "#2B224C",
    gradientTo: "#5A478C",
    accentHex: "#FDE68A",
    uprightKeywords: ["Người dẫn đường", "Giá trị bền vững", "Học hỏi chuyên sâu"],
    reversedKeywords: ["Lối mòn cũ", "Muốn bứt phá quy tắc", "Tự tìm lối riêng"],
    uprightCore:
      "Một người có kinh nghiệm hoặc một phương pháp chuẩn mực đã được kiểm chứng sẽ là điểm tựa đáng tin cậy cho bạn lúc này.",
    reversedCore:
      "Cách làm truyền thống không còn tối ưu cho bài toán mới; bạn được khuyến khích thử nghiệm góc nhìn sáng tạo riêng.",
  },
  {
    id: 6,
    roman: "VI",
    nameEn: "The Lovers",
    nameVi: "Đôi Tình Nhân Đồng Điệu",
    element: "Khí • Kết Nối",
    motif: "lovers",
    gradientFrom: "#4F1939",
    gradientTo: "#A8386B",
    accentHex: "#F9A8D4",
    uprightKeywords: ["Đồng điệu sâu sắc", "Lựa chọn từ trái tim", "Hợp tác ăn ý"],
    reversedKeywords: ["Lệch nhịp giao tiếp", "Phân vân hai ngả", "Chưa thống nhất"],
    uprightCore:
      "Sự gắn kết chân thành và đồng điệu giá trị đang mở ra mối quan hệ hoặc sự hợp tác vô cùng tốt đẹp.",
    reversedCore:
      "Đang có sự lưỡng lự giữa lý trí và cảm xúc hoặc hiểu chưa trọn ý nhau; cần một cuộc trò chuyện thẳng thắn để tháo gỡ.",
  },
  {
    id: 7,
    roman: "VII",
    nameEn: "The Chariot",
    nameVi: "Chiến Xa Bứt Tốc",
    element: "Nước • Chinh Phục",
    motif: "chariot",
    gradientFrom: "#102848",
    gradientTo: "#1F6E8C",
    accentHex: "#FACC15",
    uprightKeywords: ["Tăng tốc mạnh mẽ", "Chiến thắng", "Ý chí sắc bén"],
    reversedKeywords: ["Chệch hướng", "Nóng vội", "Cần cầm cương lại"],
    uprightCore:
      "Đà tiến của bạn đang rất mạnh! Hãy giữ chặt tay lái, thống nhất hai luồng lực đối lập để băng thẳng tới đích.",
    reversedCore:
      "Chạy nhanh khi chưa khóa rõ đích đến dễ làm hao sức; hãy chỉnh lại la bàn định hướng trước khi nhấn ga.",
  },
  {
    id: 8,
    roman: "VIII",
    nameVi: "Sức Mạnh Nội Tại",
    nameEn: "Strength",
    element: "Lửa • Bản Lĩnh Dịu Dàng",
    motif: "strength",
    gradientFrom: "#4C2512",
    gradientTo: "#B45309",
    accentHex: "#FDE047",
    uprightKeywords: ["Kiên cường", "Thuyết phục mềm mỏng", "Làm chủ cảm xúc"],
    reversedKeywords: ["Tự ti tạm thời", "Nóng nảy", "Mệt mỏi tinh thần"],
    uprightCore:
      "Sức mạnh lớn nhất lúc này không nằm ở sự gay gắt mà ở lòng kiên nhẫn, sự điềm tĩnh và bản lĩnh ấm áp bên trong bạn.",
    reversedCore:
      "Đừng để phút chốc mệt mỏi khiến bạn nghi ngờ năng lực thật của mình; hít thở sâu và lấy lại sự tự tin vốn có.",
  },
  {
    id: 9,
    roman: "IX",
    nameEn: "The Hermit",
    nameVi: "Ẩn Sĩ Soi Đèn",
    element: "Đất • Chiêm Nghiệm",
    motif: "hermit",
    gradientFrom: "#182232",
    gradientTo: "#3B526B",
    accentHex: "#FEF08A",
    uprightKeywords: ["Tĩnh tâm suy xét", "Ánh sáng trí tuệ", "Hiểu rõ mình muốn gì"],
    reversedKeywords: ["Thu mình quá mức", "Ngại chia sẻ", "Loay hoay một mình"],
    uprightCore:
      "Một khoảng lặng tập trung sâu sẽ giúp ngọn đèn trí tuệ của bạn soi rõ hướng đi tiếp theo mà không bị đám đông chi phối.",
    reversedCore:
      "Đừng ôm mọi trăn trở một mình quá lâu; mở lời trao đổi với một người đáng tin sẽ giúp nút thắt mở ra nhanh gấp đôi.",
  },
  {
    id: 10,
    roman: "X",
    nameEn: "Wheel of Fortune",
    nameVi: "Bánh Xe Vận Mệnh",
    element: "Lửa • Chuyển Vận",
    motif: "wheel",
    gradientFrom: "#27184A",
    gradientTo: "#6D28D9",
    accentHex: "#FCD34D",
    uprightKeywords: ["Bước ngoặt may mắn", "Thời vận xoay chuyển", "Cơ duyên bất ngờ"],
    reversedKeywords: ["Chậm nhịp tạm thời", "Kháng cự thay đổi", "Chờ thời cơ chín"],
    uprightCore:
      "Bánh xe vận mệnh đang xoay sang chu kỳ thuận lợi! Một cơ hội hoặc bước chuyển tích cực bất ngờ sắp gõ cửa.",
    reversedCore:
      "Guồng quay bên ngoài đang đổi chiều; thay vì gồng mình chống lại sự thay đổi, hãy linh hoạt nương theo để đón nhịp lên mới.",
  },
  {
    id: 11,
    roman: "XI",
    nameEn: "Justice",
    nameVi: "Cán Cân Công Lý",
    element: "Khí • Minh Bạch",
    motif: "justice",
    gradientFrom: "#142F43",
    gradientTo: "#276678",
    accentHex: "#FDE68A",
    uprightKeywords: ["Công bằng xứng đáng", "Quyết định khách quan", "Rõ ràng minh bạch"],
    reversedKeywords: ["Thiên vị cảm tính", "Chưa đủ dữ kiện", "Thiếu cân bằng"],
    uprightCore:
      "Mọi nỗ lực nghiêm túc của bạn sẽ nhận lại kết quả xứng đáng; hãy quyết định dựa trên sự thật rõ ràng và công tâm.",
    reversedCore:
      "Hãy kiểm tra lại các điều khoản và góc nhìn hai chiều để tránh đánh giá cảm tính khi thông tin chưa đầy đủ.",
  },
  {
    id: 12,
    roman: "XII",
    nameEn: "The Hanged Man",
    nameVi: "Góc Nhìn Đảo Ngược",
    element: "Nước • Thấu Thị Mới",
    motif: "hanged",
    gradientFrom: "#153243",
    gradientTo: "#2A7B88",
    accentHex: "#A5F3FC",
    uprightKeywords: ["Đổi góc nhìn", "Tạm dừng chiến lược", "Giác ngộ ý tưởng mới"],
    reversedKeywords: ["Trì hoãn vô ích", "Bế tắc vì cố chấp", "Sốt ruột"],
    uprightCore:
      "Tạm dừng một nhịp và lật ngược góc nhìn quen thuộc sẽ giúp bạn phát hiện ra lời giải cực kỳ độc đáo mà người khác bỏ lỡ.",
    reversedCore:
      "Đã đến lúc thôi chần chừ chờ đợi trong thế bị động; một quyết định dứt khoát sẽ giải phóng năng lượng đang bị kẹt.",
  },
  {
    id: 13,
    roman: "XIII",
    nameEn: "Death",
    nameVi: "Tái Sinh Chuyển Hóa",
    element: "Nước • Lột Xác",
    motif: "death",
    gradientFrom: "#1B1B2F",
    gradientTo: "#413C69",
    accentHex: "#F9A8D4",
    uprightKeywords: ["Khép cũ mở mới", "Chuyển hóa mạnh mẽ", "Buông bỏ gánh nặng"],
    reversedKeywords: ["Ngại thay đổi", "Níu giữ thói quen cũ", "Chuyển giao chậm"],
    uprightCore:
      "Một chương cũ không còn phù hợp đang khép lại để nhường chỗ cho phiên bản rực rỡ và nhẹ nhõm hơn của bạn.",
    reversedCore:
      "Việc lưu luyến cách làm hay trạng thái cũ đang kìm chân cơ hội mới; hãy mạnh dạn dọn khoảng trống cho điều tốt đẹp bước vào.",
  },
  {
    id: 14,
    roman: "XIV",
    nameEn: "Temperance",
    nameVi: "Thiên Thần Dung Hòa",
    element: "Lửa • Cân Bằng",
    motif: "temperance",
    gradientFrom: "#1A365D",
    gradientTo: "#319795",
    accentHex: "#FBD38D",
    uprightKeywords: ["Hài hòa khéo léo", "Kiên nhẫn pha trộn", "Bình an nội tại"],
    reversedKeywords: ["Quá tải lệch nhịp", "Thiếu điều độ", "Xung đột ưu tiên"],
    uprightCore:
      "Sự kết hợp hài hòa giữa hai yếu tố tưởng chừng khác biệt sẽ tạo nên công thức thành công bền vững và êm đẹp nhất.",
    reversedCore:
      "Nhịp sinh hoạt hoặc công việc đang nghiêng lệch về một cực; hãy điều chỉnh lại sự cân bằng trước khi bước tiếp.",
  },
  {
    id: 15,
    roman: "XV",
    nameEn: "The Devil",
    nameVi: "Xiềng Xích Tự Tháo",
    element: "Đất • Nhận Diện Ràng Buộc",
    motif: "devil",
    gradientFrom: "#2B1118",
    gradientTo: "#6B1D2F",
    accentHex: "#FB923C",
    uprightKeywords: ["Nhận diện nỗi sợ", "Tham vọng mạnh", "Cần tỉnh táo trước cám dỗ"],
    reversedKeywords: ["Cởi bỏ áp lực", "Thoát khỏi giới hạn cũ", "Lấy lại tự do"],
    uprightCore:
      "Một nỗi lo hoặc thói quen lặp lại đang làm bạn tự giới hạn mình; chỉ cần nhìn thẳng vào nó, chiếc khóa ấy thực ra nằm trong tay bạn.",
    reversedCore:
      "Tin rất tích cực: bạn đang rũ bỏ được áp lực tâm lý đeo bám bấy lâu để lấy lại sự chủ động và thanh thản!",
  },
  {
    id: 16,
    roman: "XVI",
    nameEn: "The Tower",
    nameVi: "Tháp Sét Thức Tỉnh",
    element: "Lửa • Khai Phá Sự Thật",
    motif: "tower",
    gradientFrom: "#23192D",
    gradientTo: "#5E2B4D",
    accentHex: "#FBBF24",
    uprightKeywords: ["Nhận ra sự thật", "Đột phá bất ngờ", "Xây lại nền móng vững"],
    reversedKeywords: ["Hóa giải biến động", "Chủ động điều chỉnh sớm", "Tránh va chạm"],
    uprightCore:
      "Một nhận thức bất ngờ giúp phá bỏ giả định thiếu thực tế, giải phóng bạn để xây dựng lại nền móng chắc chắn hơn gấp bội.",
    reversedCore:
      "Bạn kịp thời nhận ra vết nứt nhỏ để chủ động gia cố từ sớm, nhờ đó chuyển hóa biến động thành bước điều chỉnh êm thấm.",
  },
  {
    id: 17,
    roman: "XVII",
    nameEn: "The Star",
    nameVi: "Ngôi Sao Hy Vọng",
    element: "Khí • Chữa Lành & Cảm Hứng",
    motif: "star",
    gradientFrom: "#0D254C",
    gradientTo: "#1E7898",
    accentHex: "#FEF08A",
    uprightKeywords: ["Hy vọng sáng rực", "Cảm hứng thanh khiết", "Được vũ trụ nâng đỡ"],
    reversedKeywords: ["Hơi nản lòng", "Cần thắp lại niềm tin", "Quên ghi nhận bản thân"],
    uprightCore:
      "Ánh sao dẫn đường đang chiếu sáng rõ rệt! Hãy vững tin vào tầm nhìn dài hạn vì năng lượng chữa lành và may mắn đang hội tụ.",
    reversedCore:
      "Đừng để vài đám mây nhỏ che khuất thành quả bạn đã đi được; hãy tự hào ghi nhận bản thân để thắp sáng lại ngọn lửa cảm hứng.",
  },
  {
    id: 18,
    roman: "XVIII",
    nameEn: "The Moon",
    nameVi: "Ánh Trăng Huyền Ảo",
    element: "Nước • Tiềm Thức",
    motif: "moon",
    gradientFrom: "#131738",
    gradientTo: "#342F6E",
    accentHex: "#E2E8F0",
    uprightKeywords: ["Nhạy cảm tinh tế", "Chờ sương tan", "Đọc vị ẩn ý"],
    reversedKeywords: ["Sương mù tan biến", "Hiểu lầm được sáng tỏ", "Hết hoang mang"],
    uprightCore:
      "Một vài chi tiết vẫn đang ẩn dưới ánh trăng mờ; đừng vội kết luận theo nỗi lo tưởng tượng mà hãy quan sát thêm thực tế.",
    reversedCore:
      "Màn sương mơ hồ đang tan dần! Sự thật và hướng giải quyết minh bạch sắp hiện ra rõ ràng trước mắt bạn.",
  },
  {
    id: 19,
    roman: "XIX",
    nameEn: "The Sun",
    nameVi: "Mặt Trời Rực Rỡ",
    element: "Lửa • Thành Công Viên Mãn",
    motif: "sun",
    gradientFrom: "#7C2D12",
    gradientTo: "#D97706",
    accentHex: "#FEF9C3",
    uprightKeywords: ["Rực rỡ viên mãn", "Thành công rõ nét", "Niềm vui lan tỏa"],
    reversedKeywords: ["Thành công đến chậm chút", "Quá cầu toàn", "Hãy vui với hiện tại"],
    uprightCore:
      "Một trong những lá bài cát tường nhất bộ Tarot! Ánh nắng ấm áp mang tới sự minh bạch, thành tựu rực rỡ và tinh thần phấn chấn.",
    reversedCore:
      "Kết quả tích cực vẫn đang trên đường tới, chỉ cần bạn bớt khắt khe cầu toàn để tận hưởng trọn vẹn niềm vui đang có.",
  },
  {
    id: 20,
    roman: "XX",
    nameEn: "Judgement",
    nameVi: "Tiếng Gọi Thức Tỉnh",
    element: "Lửa • Bước Ngoặt Lớn",
    motif: "judgement",
    gradientFrom: "#291A44",
    gradientTo: "#6B3FA0",
    accentHex: "#FDE68A",
    uprightKeywords: ["Quyết định mang tính bước ngoặt", "Nâng tầm bản thân", "Gặt hái"],
    reversedKeywords: ["Tự phán xét khắt khe", "Chần chừ trước cơ hội lớn", "Cần tha thứ cho mình"],
    uprightCore:
      "Thời khắc chín muồi để đưa ra quyết định nâng tầm vị thế của bạn; những gì bạn vun đắp trước đây đang được ghi nhận xứng đáng.",
    reversedCore:
      "Hãy ngừng tự trách về những chuyện đã qua; rút ra bài học nhẹ nhàng rồi tự tin đón nhận tiếng gọi của cơ hội mới.",
  },
  {
    id: 21,
    roman: "XXI",
    nameEn: "The World",
    nameVi: "Thế Giới Viên Thành",
    element: "Đất • Trọn Vẹn",
    motif: "world",
    gradientFrom: "#0F3D3E",
    gradientTo: "#1F7A8C",
    accentHex: "#FDE047",
    uprightKeywords: ["Hoàn thành xuất sắc", "Viên mãn trọn vẹn", "Mở ra chân trời lớn"],
    reversedKeywords: ["Còn 1 mảnh ghép cuối", "Đừng bỏ cuộc sát đích", "Khép lại việc dở"],
    uprightCore:
      "Các mảnh ghép đang khớp lại thành một vòng tròn viên mãn! Bạn sắp hoàn tất trọn vẹn mục tiêu và mở ra tầm cao mới.",
    reversedCore:
      "Bạn đã đi được 90% chặng đường rồi; chỉ cần hoàn tất chỉn chu khâu cuối cùng là bức tranh thành công sẽ khép vòng hoàn hảo.",
  },
];
