import type { DifficultyLevel, VocabItem } from "@/types/game";
import { mulberry32 } from "../registry";

export const BILINGUAL_VOCAB: VocabItem[] = [
  // ================= LEVEL 1: TẬP SỰ (Từ vựng hằng ngày dễ nhớ) =================
  { en: "happy", ipa: "/ˈhæpi/", pos: "tính từ", vi: "vui vẻ, hạnh phúc", exampleEn: "She feels happy today.", exampleVi: "Hôm nay cô ấy cảm thấy vui vẻ.", level: 1 },
  { en: "friend", ipa: "/frend/", pos: "danh từ", vi: "người bạn", exampleEn: "My best friend lives nearby.", exampleVi: "Bạn thân của tôi sống ở gần đây.", level: 1 },
  { en: "travel", ipa: "/ˈtrævəl/", pos: "động từ", vi: "du lịch, đi lại", exampleEn: "We love to travel together.", exampleVi: "Chúng tôi thích đi du lịch cùng nhau.", level: 1 },
  { en: "weather", ipa: "/ˈweðər/", pos: "danh từ", vi: "thời tiết", exampleEn: "The weather is sunny now.", exampleVi: "Thời tiết bây giờ đang nắng đẹp.", level: 1 },
  { en: "coffee", ipa: "/ˈkɔːfi/", pos: "danh từ", vi: "cà phê", exampleEn: "I drink iced coffee every morning.", exampleVi: "Tôi uống cà phê đá mỗi sáng.", level: 1 },
  { en: "library", ipa: "/ˈlaɪbreri/", pos: "danh từ", vi: "thư viện", exampleEn: "The library is very quiet.", exampleVi: "Thư viện rất yên tĩnh.", level: 1 },
  { en: "ocean", ipa: "/ˈoʊʃən/", pos: "danh từ", vi: "đại dương, biển lớn", exampleEn: "Birds flew over the blue ocean.", exampleVi: "Những chú chim bay qua đại dương xanh.", level: 1 },
  { en: "mountain", ipa: "/ˈmaʊntən/", pos: "danh từ", vi: "ngọn núi", exampleEn: "They climbed the tall mountain.", exampleVi: "Họ đã leo lên ngọn núi cao.", level: 1 },
  { en: "healthy", ipa: "/ˈhelθi/", pos: "tính từ", vi: "khỏe mạnh, lành mạnh", exampleEn: "Fresh fruit keeps you healthy.", exampleVi: "Trái cây tươi giúp bạn khỏe mạnh.", level: 1 },
  { en: "dream", ipa: "/driːm/", pos: "danh từ", vi: "giấc mơ, ước mơ", exampleEn: "Never give up on your dream.", exampleVi: "Đừng bao giờ từ bỏ ước mơ của bạn.", level: 1 },
  { en: "honest", ipa: "/ˈɒnɪst/", pos: "tính từ", vi: "trung thực, thật thà", exampleEn: "Always be honest with your team.", exampleVi: "Luôn trung thực với đội nhóm của bạn.", level: 1 },
  { en: "brave", ipa: "/breɪv/", pos: "tính từ", vi: "dũng cảm", exampleEn: "The brave dog helped the child.", exampleVi: "Chú chó dũng cảm đã giúp đứa trẻ.", level: 1 },
  { en: "create", ipa: "/kriˈeɪt/", pos: "động từ", vi: "tạo ra, sáng tạo", exampleEn: "Let us create a new game room.", exampleVi: "Hãy tạo một phòng chơi game mới nhé.", level: 1 },
  { en: "remember", ipa: "/rɪˈmembər/", pos: "động từ", vi: "ghi nhớ", exampleEn: "Please remember this room code.", exampleVi: "Vui lòng nhớ mã phòng này.", level: 1 },
  { en: "smile", ipa: "/smaɪl/", pos: "động từ", vi: "mỉm cười", exampleEn: "Your smile brightens the room.", exampleVi: "Nụ cười của bạn làm bừng sáng căn phòng.", level: 1 },
  { en: "morning", ipa: "/ˈmɔːrnɪŋ/", pos: "danh từ", vi: "buổi sáng", exampleEn: "Good morning, everyone!", exampleVi: "Chào buổi sáng mọi người!", level: 1 },
  { en: "kitchen", ipa: "/ˈkɪtʃən/", pos: "danh từ", vi: "nhà bếp", exampleEn: "Soup is cooking in the kitchen.", exampleVi: "Món súp đang được nấu trong bếp.", level: 1 },
  { en: "garden", ipa: "/ˈɡɑːrdən/", pos: "danh từ", vi: "khu vườn", exampleEn: "Flowers grow in the small garden.", exampleVi: "Hoa nở trong khu vườn nhỏ.", level: 1 },
  { en: "bridge", ipa: "/brɪdʒ/", pos: "danh từ", vi: "cây cầu", exampleEn: "We walked across the wooden bridge.", exampleVi: "Chúng tôi đi bộ qua cây cầu gỗ.", level: 1 },
  { en: "river", ipa: "/ˈrɪvər/", pos: "danh từ", vi: "dòng sông", exampleEn: "The river flows toward the sea.", exampleVi: "Dòng sông chảy ra hướng biển.", level: 1 },
  { en: "ticket", ipa: "/ˈtɪkɪt/", pos: "danh từ", vi: "tấm vé", exampleEn: "Keep your movie ticket safe.", exampleVi: "Hãy giữ kỹ vé xem phim của bạn.", level: 1 },
  { en: "market", ipa: "/ˈmɑːrkɪt/", pos: "danh từ", vi: "chợ, thị trường", exampleEn: "We bought vegetables at the market.", exampleVi: "Chúng tôi mua rau ở ngoài chợ.", level: 1 },
  { en: "music", ipa: "/ˈmjuːzɪk/", pos: "danh từ", vi: "âm nhạc", exampleEn: "Soft music helps me focus.", exampleVi: "Nhạc nhẹ giúp tôi tập trung.", level: 1 },
  { en: "answer", ipa: "/ˈænsər/", pos: "danh từ", vi: "câu trả lời", exampleEn: "That is the right answer!", exampleVi: "Đó là câu trả lời chính xác!", level: 1 },
  { en: "fast", ipa: "/fæst/", pos: "tính từ", vi: "nhanh chóng", exampleEn: "You typed that word so fast.", exampleVi: "Bạn gõ từ đó nhanh quá.", level: 1 },
  { en: "quiet", ipa: "/ˈkwaɪət/", pos: "tính từ", vi: "yên lặng, tĩnh lặng", exampleEn: "The park feels quiet at dusk.", exampleVi: "Công viên khá yên tĩnh lúc chiều tà.", level: 1 },
  { en: "strong", ipa: "/strɒŋ/", pos: "tính từ", vi: "mạnh mẽ, chắc khỏe", exampleEn: "She has a strong memory.", exampleVi: "Cô ấy có trí nhớ rất tốt.", level: 1 },
  { en: "lucky", ipa: "/ˈlʌki/", pos: "tính từ", vi: "may mắn", exampleEn: "Today feels like my lucky day.", exampleVi: "Hôm nay có vẻ là ngày may mắn của tôi.", level: 1 },
  { en: "learn", ipa: "/lɜːrn/", pos: "động từ", vi: "học hỏi", exampleEn: "We learn new words by playing.", exampleVi: "Chúng ta học từ mới thông qua chơi game.", level: 1 },
  { en: "share", ipa: "/ʃer/", pos: "động từ", vi: "chia sẻ", exampleEn: "Share this link with friends.", exampleVi: "Chia sẻ đường link này cho bạn bè nhé.", level: 1 },
  { en: "bright", ipa: "/braɪt/", pos: "tính từ", vi: "sáng sủa, thông minh", exampleEn: "The stars look bright tonight.", exampleVi: "Những vì sao đêm nay thật sáng.", level: 1 },
  { en: "simple", ipa: "/ˈsɪmpəl/", pos: "tính từ", vi: "đơn giản, dễ hiểu", exampleEn: "The rules are very simple.", exampleVi: "Luật chơi rất đơn giản.", level: 1 },
  { en: "choice", ipa: "/tʃɔɪs/", pos: "danh từ", vi: "sự lựa chọn", exampleEn: "Pick the best choice quickly.", exampleVi: "Chọn đáp án đúng nhất thật nhanh.", level: 1 },
  { en: "energy", ipa: "/ˈenərdʒi/", pos: "danh từ", vi: "năng lượng", exampleEn: "Music gives me extra energy.", exampleVi: "Âm nhạc tiếp thêm năng lượng cho tôi.", level: 1 },
  { en: "planet", ipa: "/ˈplænɪt/", pos: "danh từ", vi: "hành tinh", exampleEn: "Earth is a blue planet.", exampleVi: "Trái Đất là một hành tinh xanh.", level: 1 },

  // ================= LEVEL 2: CHIẾN BINH (Giao tiếp & Công việc) =================
  { en: "achieve", ipa: "/əˈtʃiːv/", pos: "động từ", vi: "đạt được, hoàn thành", exampleEn: "He worked hard to achieve his goal.", exampleVi: "Anh ấy cố gắng để đạt được mục tiêu.", level: 2 },
  { en: "improve", ipa: "/ɪmˈpruːv/", pos: "động từ", vi: "cải thiện, nâng cao", exampleEn: "Daily games improve your speed.", exampleVi: "Chơi mỗi ngày giúp cải thiện tốc độ.", level: 2 },
  { en: "prepare", ipa: "/prɪˈper/", pos: "động từ", vi: "chuẩn bị", exampleEn: "Please prepare for round two.", exampleVi: "Hãy chuẩn bị cho vòng hai.", level: 2 },
  { en: "schedule", ipa: "/ˈskedʒuːl/", pos: "danh từ", vi: "lịch trình, thời gian biểu", exampleEn: "Check your schedule before noon.", exampleVi: "Kiểm tra lịch trình trước buổi trưa.", level: 2 },
  { en: "confident", ipa: "/ˈkɒnfɪdənt/", pos: "tính từ", vi: "tự tin", exampleEn: "Stay confident during the final match.", exampleVi: "Giữ sự tự tin trong trận chung kết.", level: 2 },
  { en: "deadline", ipa: "/ˈdedlaɪn/", pos: "danh từ", vi: "hạn chót", exampleEn: "We finished before the deadline.", exampleVi: "Chúng tôi hoàn thành trước hạn chót.", level: 2 },
  { en: "feedback", ipa: "/ˈfiːdbæk/", pos: "danh từ", vi: "phản hồi, góp ý", exampleEn: "Thanks for your helpful feedback.", exampleVi: "Cảm ơn những góp ý hữu ích của bạn.", level: 2 },
  { en: "opportunity", ipa: "/ˌɒpərˈtuːnəti/", pos: "danh từ", vi: "cơ hội", exampleEn: "This is a great opportunity to win.", exampleVi: "Đây là cơ hội tuyệt vời để chiến thắng.", level: 2 },
  { en: "solution", ipa: "/səˈluːʃən/", pos: "danh từ", vi: "giải pháp, lời giải", exampleEn: "We found a quick solution.", exampleVi: "Chúng tôi đã tìm ra giải pháp nhanh.", level: 2 },
  { en: "challenge", ipa: "/ˈtʃælɪndʒ/", pos: "danh từ", vi: "thử thách", exampleEn: "Ready for a harder challenge?", exampleVi: "Sẵn sàng cho thử thách khó hơn chưa?", level: 2 },
  { en: "strategy", ipa: "/ˈstrætədʒi/", pos: "danh từ", vi: "chiến lược", exampleEn: "Our team picked a smart strategy.", exampleVi: "Đội chúng tôi đã chọn chiến lược thông minh.", level: 2 },
  { en: "flexible", ipa: "/ˈfleksəbəl/", pos: "tính từ", vi: "linh hoạt", exampleEn: "Be flexible when plans change.", exampleVi: "Hãy linh hoạt khi kế hoạch thay đổi.", level: 2 },
  { en: "grateful", ipa: "/ˈɡreɪtfəl/", pos: "tính từ", vi: "biết ơn", exampleEn: "I am grateful for your help.", exampleVi: "Tôi rất biết ơn sự giúp đỡ của bạn.", level: 2 },
  { en: "recommend", ipa: "/ˌrekəˈmend/", pos: "động từ", vi: "đề xuất, giới thiệu", exampleEn: "I recommend starting with Level 1.", exampleVi: "Tôi gợi ý bắt đầu từ cấp độ 1.", level: 2 },
  { en: "patient", ipa: "/ˈpeɪʃənt/", pos: "tính từ", vi: "kiên nhẫn", exampleEn: "Stay patient on tricky words.", exampleVi: "Hãy kiên nhẫn với các từ khó.", level: 2 },
  { en: "creative", ipa: "/kriˈeɪtɪv/", pos: "tính từ", vi: "sáng tạo", exampleEn: "She shared a creative idea.", exampleVi: "Cô ấy chia sẻ một ý tưởng sáng tạo.", level: 2 },
  { en: "reliable", ipa: "/rɪˈlaɪəbəl/", pos: "tính từ", vi: "đáng tin cậy", exampleEn: "He is a reliable teammate.", exampleVi: "Anh ấy là một đồng đội đáng tin cậy.", level: 2 },
  { en: "discover", ipa: "/dɪˈskʌvər/", pos: "động từ", vi: "khám phá, phát hiện", exampleEn: "Discover hidden clues in Cipher Race.", exampleVi: "Khám phá manh mối ẩn trong Cipher Race.", level: 2 },
  { en: "balance", ipa: "/ˈbæləns/", pos: "danh từ", vi: "sự cân bằng", exampleEn: "Find a balance between speed and accuracy.", exampleVi: "Cân bằng giữa tốc độ và độ chính xác.", level: 2 },
  { en: "courage", ipa: "/ˈkɜːrɪdʒ/", pos: "danh từ", vi: "lòng can đảm", exampleEn: "It takes courage to try new things.", exampleVi: "Cần sự can đảm để thử điều mới mẻ.", level: 2 },
  { en: "memory", ipa: "/ˈmeməri/", pos: "danh từ", vi: "trí nhớ, kỷ niệm", exampleEn: "Neural Rush trains your short-term memory.", exampleVi: "Neural Rush rèn luyện trí nhớ ngắn hạn.", level: 2 },
  { en: "victory", ipa: "/ˈvɪktəri/", pos: "danh từ", vi: "chiến thắng", exampleEn: "One more point secures victory.", exampleVi: "Thêm một điểm nữa là chắc chắn thắng.", level: 2 },
  { en: "support", ipa: "/səˈpɔːrt/", pos: "động từ", vi: "hỗ trợ, ủng hộ", exampleEn: "Friends support each other in raids.", exampleVi: "Bạn bè hỗ trợ nhau khi đánh Boss.", level: 2 },
  { en: "curious", ipa: "/ˈkjʊəriəs/", pos: "tính từ", vi: "tò mò, ham học hỏi", exampleEn: "Curious minds learn twice as fast.", exampleVi: "Người ham học hỏi tiến bộ nhanh gấp đôi.", level: 2 },
  { en: "comfort", ipa: "/ˈkʌmfərt/", pos: "danh từ", vi: "sự thoải mái", exampleEn: "Practice brings comfort with English.", exampleVi: "Luyện tập giúp bạn thoải mái hơn với tiếng Anh.", level: 2 },
  { en: "purpose", ipa: "/ˈpɜːrpəs/", pos: "danh từ", vi: "mục đích", exampleEn: "Every round has a clear purpose.", exampleVi: "Mỗi vòng đấu đều có mục đích rõ ràng.", level: 2 },
  { en: "effort", ipa: "/ˈefərt/", pos: "danh từ", vi: "nỗ lực, cố gắng", exampleEn: "Great scores reward steady effort.", exampleVi: "Điểm cao luôn xứng đáng với nỗ lực bền bỉ.", level: 2 },
  { en: "remind", ipa: "/rɪˈmaɪnd/", pos: "động từ", vi: "nhắc nhở", exampleEn: "Remind your squad about the match.", exampleVi: "Nhắc cả nhóm nhớ giờ đấu nhé.", level: 2 },
  { en: "smooth", ipa: "/smuːð/", pos: "tính từ", vi: "mượt mà, suôn sẻ", exampleEn: "The new game feels very smooth.", exampleVi: "Trò chơi mới chạy rất mượt mà.", level: 2 },
  { en: "reward", ipa: "/rɪˈwɔːrd/", pos: "danh từ", vi: "phần thưởng", exampleEn: "Claim your daily quest reward!", exampleVi: "Nhận phần thưởng nhiệm vụ ngày đi!", level: 2 },
  { en: "promise", ipa: "/ˈprɒmɪs/", pos: "động từ", vi: "hứa hẹn", exampleEn: "I promise to play one more game.", exampleVi: "Tôi hứa sẽ chơi thêm một ván nữa thôi.", level: 2 },
  { en: "explore", ipa: "/ɪkˈsplɔːr/", pos: "động từ", vi: "khám phá", exampleEn: "Explore all six arenas in the hub.", exampleVi: "Khám phá đủ cả 6 đấu trường trong sảnh.", level: 2 },
  { en: "notice", ipa: "/ˈnoʊtɪs/", pos: "động từ", vi: "nhận ra, chú ý", exampleEn: "Did you notice the hidden hint?", exampleVi: "Bạn có để ý gợi ý ẩn kia không?", level: 2 },
  { en: "average", ipa: "/ˈævərɪdʒ/", pos: "tính từ", vi: "trung bình", exampleEn: "Your average reaction time improved.", exampleVi: "Thời gian phản xạ trung bình của bạn tốt hơn rồi.", level: 2 },
  { en: "compare", ipa: "/kəmˈper/", pos: "động từ", vi: "so sánh", exampleEn: "Compare both numbers quickly.", exampleVi: "So sánh nhanh cả hai con số.", level: 2 },

  // ================= LEVEL 3: CAO THỦ (Cụm động từ & Thành ngữ thông dụng) =================
  { en: "give up", ipa: "/ɡɪv ʌp/", pos: "cụm động từ", vi: "từ bỏ, bỏ cuộc", exampleEn: "Do not give up after one mistake.", exampleVi: "Đừng bỏ cuộc chỉ sau một lần sai.", level: 3 },
  { en: "figure out", ipa: "/ˈfɪɡjər aʊt/", pos: "cụm động từ", vi: "tìm ra, hiểu ra", exampleEn: "Can you figure out this word?", exampleVi: "Bạn có tìm ra từ này không?", level: 3 },
  { en: "look forward to", ipa: "/lʊk ˈfɔːrwərd tuː/", pos: "cụm từ", vi: "mong đợi, háo hức", exampleEn: "I look forward to our rematch.", exampleVi: "Tôi rất mong chờ trận tái đấu của chúng ta.", level: 3 },
  { en: "break the ice", ipa: "/breɪk ði aɪs/", pos: "thành ngữ", vi: "phá tan sự ngại ngùng", exampleEn: "A quick game helps break the ice.", exampleVi: "Chơi nhanh một ván giúp mọi người hết ngại.", level: 3 },
  { en: "piece of cake", ipa: "/piːs əv keɪk/", pos: "thành ngữ", vi: "dễ như ăn bánh", exampleEn: "Level one is a piece of cake!", exampleVi: "Cấp độ 1 dễ như ăn bánh luôn!", level: 3 },
  { en: "run out of", ipa: "/rʌn aʊt əv/", pos: "cụm động từ", vi: "hết, cạn kiệt", exampleEn: "Hurry before you run out of time!", exampleVi: "Nhanh lên kẻo hết giờ bây giờ!", level: 3 },
  { en: "catch up", ipa: "/kætʃ ʌp/", pos: "cụm động từ", vi: "bắt kịp, đuổi kịp", exampleEn: "She typed faster to catch up.", exampleVi: "Cô ấy gõ nhanh hơn để đuổi kịp.", level: 3 },
  { en: "turn down", ipa: "/tɜːrn daʊn/", pos: "cụm động từ", vi: "từ chối (hoặc vặn nhỏ)", exampleEn: "He had to turn down the offer.", exampleVi: "Anh ấy đành từ chối lời đề nghị.", level: 3 },
  { en: "put off", ipa: "/pʊt ɒf/", pos: "cụm động từ", vi: "trì hoãn", exampleEn: "Never put off your daily practice.", exampleVi: "Đừng bao giờ trì hoãn việc luyện tập.", level: 3 },
  { en: "get along with", ipa: "/ɡet əˈlɒŋ wɪð/", pos: "cụm từ", vi: "hòa hợp, thân thiết với", exampleEn: "Everyone gets along with the host.", exampleVi: "Ai cũng hòa hợp với chủ phòng.", level: 3 },
  { en: "keep in touch", ipa: "/kiːp ɪn tʌtʃ/", pos: "cụm từ", vi: "giữ liên lạc", exampleEn: "Let us keep in touch after work.", exampleVi: "Hãy giữ liên lạc sau giờ làm nhé.", level: 3 },
  { en: "on the same page", ipa: "/ɒn ðə seɪm peɪdʒ/", pos: "thành ngữ", vi: "cùng quan điểm, hiểu ý nhau", exampleEn: "Now the whole team is on the same page.", exampleVi: "Giờ cả nhóm đã thống nhất cùng quan điểm.", level: 3 },
  { en: "in the long run", ipa: "/ɪn ðə lɒŋ rʌn/", pos: "thành ngữ", vi: "về lâu về dài", exampleEn: "Accuracy pays off in the long run.", exampleVi: "Độ chính xác luôn có lợi về lâu dài.", level: 3 },
  { en: "come across", ipa: "/kʌm əˈkrɒs/", pos: "cụm động từ", vi: "tình cờ bắt gặp", exampleEn: "I came across a rare new word.", exampleVi: "Tôi tình cờ gặp một từ mới rất hay.", level: 3 },
  { en: "carry on", ipa: "/ˈkæri ɒn/", pos: "cụm động từ", vi: "tiếp tục", exampleEn: "Carry on and finish the streak!", exampleVi: "Tiếp tục nào, hoàn thành chuỗi thắng đi!", level: 3 },
  { en: "show up", ipa: "/ʃoʊ ʌp/", pos: "cụm động từ", vi: "xuất hiện, có mặt", exampleEn: "Five friends showed up in the lobby.", exampleVi: "Năm người bạn đã vào phòng chờ.", level: 3 },
  { en: "calm down", ipa: "/kɑːm daʊn/", pos: "cụm động từ", vi: "bình tĩnh lại", exampleEn: "Calm down when the bomb ticks fast.", exampleVi: "Bình tĩnh lại khi bom đếm nhanh nhé.", level: 3 },
  { en: "take part in", ipa: "/teɪk pɑːrt ɪn/", pos: "cụm từ", vi: "tham gia vào", exampleEn: "Take part in the weekend ladder.", exampleVi: "Tham gia bảng xếp hạng cuối tuần nào.", level: 3 },
  { en: "by chance", ipa: "/baɪ tʃæns/", pos: "cụm từ", vi: "tình cờ, ngẫu nhiên", exampleEn: "I guessed the letter by chance.", exampleVi: "Tôi đoán trúng chữ cái đó một cách tình cờ.", level: 3 },
  { en: "make sense", ipa: "/meɪk sens/", pos: "cụm từ", vi: "hợp lý, có nghĩa", exampleEn: "That answer makes total sense.", exampleVi: "Câu trả lời đó hoàn toàn hợp lý.", level: 3 },
  { en: "call it a day", ipa: "/kɔːl ɪt ə deɪ/", pos: "thành ngữ", vi: "kết thúc ngày làm việc/chơi", exampleEn: "One last win, then call it a day.", exampleVi: "Thắng thêm ván cuối rồi nghỉ nhé.", level: 3 },
  { en: "under the weather", ipa: "/ˈʌndər ðə ˈweðər/", pos: "thành ngữ", vi: "cảm thấy hơi mệt, không khỏe", exampleEn: "She feels a bit under the weather.", exampleVi: "Hôm nay cô ấy thấy hơi mệt trong người.", level: 3 },
  { en: "hit the nail", ipa: "/hɪt ðə neɪl/", pos: "thành ngữ", vi: "nói trúng phóc, chuẩn xác", exampleEn: "Your guess really hit the nail.", exampleVi: "Phán đoán của bạn trúng phóc luôn.", level: 3 },
  { en: "set up", ipa: "/set ʌp/", pos: "cụm động từ", vi: "thiết lập, tạo dựng", exampleEn: "Let me set up a private room.", exampleVi: "Để tôi tạo một phòng riêng tư nhé.", level: 3 },
  { en: "pick up", ipa: "/pɪk ʌp/", pos: "cụm động từ", vi: "tiếp thu nhanh, học lỏm", exampleEn: "Kids pick up new words quickly.", exampleVi: "Trẻ nhỏ tiếp thu từ mới rất nhanh.", level: 3 },
  { en: "check out", ipa: "/tʃek aʊt/", pos: "cụm động từ", vi: "xem thử, kiểm tra", exampleEn: "Check out the new armory frames!", exampleVi: "Xem thử mấy khung avatar mới trong cửa hàng kìa!", level: 3 },
  { en: "keep up", ipa: "/kiːp ʌp/", pos: "cụm động từ", vi: "theo kịp, duy trì", exampleEn: "Keep up the awesome winning streak!", exampleVi: "Duy trì chuỗi thắng ấn tượng nhé!", level: 3 },
  { en: "work out", ipa: "/wɜːrk aʊt/", pos: "cụm động từ", vi: "tập thể dục, hoặc giải quyết ổn", exampleEn: "Everything will work out smoothly.", exampleVi: "Mọi thứ rồi sẽ ổn thỏa suôn sẻ thôi.", level: 3 },
  { en: "look up", ipa: "/lʊk ʌp/", pos: "cụm động từ", vi: "tra cứu (từ điển/thông tin)", exampleEn: "Look up any word after the match.", exampleVi: "Tra nghĩa các từ mới ngay sau trận đấu.", level: 3 },
  { en: "back up", ipa: "/bæk ʌp/", pos: "cụm động từ", vi: "sao lưu, hoặc hỗ trợ", exampleEn: "Always back up your progress online.", exampleVi: "Luôn lưu tài khoản để sao lưu tiến trình.", level: 3 },

  // ================= LEVEL 4: ÁC MỘNG (IELTS & Công nghệ hiện đại) =================
  { en: "resilient", ipa: "/rɪˈzɪljənt/", pos: "tính từ", vi: "kiên cường, phục hồi nhanh", exampleEn: "A resilient player stays calm after losing.", exampleVi: "Người chơi kiên cường luôn bình tĩnh sau khi thua.", level: 4 },
  { en: "inevitable", ipa: "/ɪnˈevɪtəbəl/", pos: "tính từ", vi: "không thể tránh khỏi", exampleEn: "Improvement is inevitable with daily play.", exampleVi: "Tiến bộ là điều chắc chắn khi luyện mỗi ngày.", level: 4 },
  { en: "sustainable", ipa: "/səˈsteɪnəbəl/", pos: "tính từ", vi: "bền vững", exampleEn: "Build a sustainable learning habit.", exampleVi: "Xây dựng thói quen học tập bền vững.", level: 4 },
  { en: "optimize", ipa: "/ˈɒptɪmaɪz/", pos: "động từ", vi: "tối ưu hóa", exampleEn: "We optimize the server for low latency.", exampleVi: "Chúng tôi tối ưu máy chủ để giảm độ trễ.", level: 4 },
  { en: "algorithm", ipa: "/ˈælɡərɪðəm/", pos: "danh từ", vi: "thuật toán", exampleEn: "The ranking algorithm rewards clean accuracy.", exampleVi: "Thuật toán xếp hạng thưởng cho độ chính xác cao.", level: 4 },
  { en: "breakthrough", ipa: "/ˈbreɪkθruː/", pos: "danh từ", vi: "bước đột phá", exampleEn: "She hit a speed breakthrough today.", exampleVi: "Hôm nay cô ấy đạt bước đột phá về tốc độ.", level: 4 },
  { en: "collaborate", ipa: "/kəˈlæbəreɪt/", pos: "động từ", vi: "hợp tác, phối hợp", exampleEn: "Players collaborate to defeat the boss.", exampleVi: "Người chơi phối hợp nhau để hạ Boss.", level: 4 },
  { en: "comprehensive", ipa: "/ˌkɒmprɪˈhensɪv/", pos: "tính từ", vi: "toàn diện, đầy đủ", exampleEn: "This hub gives a comprehensive workout.", exampleVi: "Nền tảng này giúp luyện kỹ năng toàn diện.", level: 4 },
  { en: "crucial", ipa: "/ˈkruːʃəl/", pos: "tính từ", vi: "quan trọng then chốt", exampleEn: "Focus is crucial in the last round.", exampleVi: "Sự tập trung là yếu tố then chốt ở vòng cuối.", level: 4 },
  { en: "enhance", ipa: "/ɪnˈhæns/", pos: "động từ", vi: "tăng cường, nâng tầm", exampleEn: "Sound packs enhance the typing feel.", exampleVi: "Gói âm thanh nâng tầm cảm giác gõ phím.", level: 4 },
  { en: "hypothesis", ipa: "/haɪˈpɒθəsɪs/", pos: "danh từ", vi: "giả thuyết", exampleEn: "Test your hypothesis with the next guess.", exampleVi: "Kiểm chứng giả thuyết của bạn ở lượt đoán tới.", level: 4 },
  { en: "implement", ipa: "/ˈɪmplɪment/", pos: "động từ", vi: "triển khai, thực hiện", exampleEn: "We implemented two new easy games.", exampleVi: "Chúng tôi đã triển khai hai game mới dễ chơi hơn.", level: 4 },
  { en: "innovative", ipa: "/ˈɪnəveɪtɪv/", pos: "tính từ", vi: "đổi mới, sáng tạo", exampleEn: "It is an innovative way to learn words.", exampleVi: "Đó là cách học từ vựng đầy sáng tạo.", level: 4 },
  { en: "mitigate", ipa: "/ˈmɪtɪɡeɪt/", pos: "động từ", vi: "giảm thiểu (rủi ro/hại)", exampleEn: "Pacing helps mitigate typing errors.", exampleVi: "Giữ nhịp giúp giảm thiểu lỗi gõ sai.", level: 4 },
  { en: "momentum", ipa: "/moʊˈmentəm/", pos: "danh từ", vi: "đà tiến, xung lực", exampleEn: "Keep your winning momentum alive!", exampleVi: "Giữ vững đà chiến thắng của bạn nhé!", level: 4 },
  { en: "transparent", ipa: "/trænsˈpærənt/", pos: "tính từ", vi: "minh bạch, trong suốt", exampleEn: "Fair scoring keeps competition transparent.", exampleVi: "Cách tính điểm rõ ràng giúp thi đấu minh bạch.", level: 4 },
  { en: "versatile", ipa: "/ˈvɜːrsətəl/", pos: "tính từ", vi: "đa năng, linh hoạt", exampleEn: "A versatile player shines in every mode.", exampleVi: "Người chơi đa năng tỏa sáng ở mọi chế độ.", level: 4 },
  { en: "threshold", ipa: "/ˈθreʃhoʊld/", pos: "danh từ", vi: "ngưỡng giới hạn", exampleEn: "Pass the threshold to reach Diamond.", exampleVi: "Vượt qua ngưỡng điểm để lên bậc Kim Cương.", level: 4 },
  { en: "authentic", ipa: "/ɔːˈθentɪk/", pos: "tính từ", vi: "chân thực, chính gốc", exampleEn: "Learn authentic phrases people actually use.", exampleVi: "Học những cụm từ chân thực hay dùng ngoài đời.", level: 4 },
  { en: "benchmark", ipa: "/ˈbentʃmɑːrk/", pos: "danh từ", vi: "mốc chuẩn đánh giá", exampleEn: "Set a new personal benchmark today.", exampleVi: "Đặt một cột mốc kỷ lục cá nhân mới hôm nay.", level: 4 },
  { en: "deduction", ipa: "/dɪˈdʌkʃən/", pos: "danh từ", vi: "sự suy luận logic", exampleEn: "Cipher Race rewards smart deduction.", exampleVi: "Cipher Race đề cao khả năng suy luận thông minh.", level: 4 },
  { en: "efficiency", ipa: "/ɪˈfɪʃənsi/", pos: "danh từ", vi: "hiệu suất, sự hiệu quả", exampleEn: "Accuracy improves overall efficiency.", exampleVi: "Chính xác giúp nâng cao hiệu suất tổng thể.", level: 4 },
  { en: "initiative", ipa: "/ɪˈnɪʃətɪv/", pos: "danh từ", vi: "sự chủ động, sáng kiến", exampleEn: "Take the initiative and host a match.", exampleVi: "Chủ động tạo phòng rủ mọi người đấu đi nào.", level: 4 },
  { en: "precision", ipa: "/prɪˈsɪʒən/", pos: "danh từ", vi: "độ chuẩn xác cao", exampleEn: "Precision beats rushed button mashing.", exampleVi: "Sự chuẩn xác đánh bại việc bấm bừa vội vã.", level: 4 },
  { en: "priority", ipa: "/praɪˈɒrəti/", pos: "danh từ", vi: "sự ưu tiên", exampleEn: "Understanding comes before pure speed.", exampleVi: "Hiểu nghĩa là ưu tiên hàng đầu trước tốc độ.", level: 4 },
  { en: "consistent", ipa: "/kənˈsɪstənt/", pos: "tính từ", vi: "nhất quán, ổn định", exampleEn: "Consistent practice beats cramming.", exampleVi: "Luyện tập đều đặn hiệu quả hơn học nhồi.", level: 4 },
  { en: "distinct", ipa: "/dɪˈstɪŋkt/", pos: "tính từ", vi: "khác biệt rõ rệt", exampleEn: "Each arena offers a distinct skill test.", exampleVi: "Mỗi đấu trường thử thách một kỹ năng riêng biệt.", level: 4 },
  { en: "simulate", ipa: "/ˈsɪmjʊleɪt/", pos: "động từ", vi: "mô phỏng", exampleEn: "Web audio simulates mechanical switches.", exampleVi: "Âm thanh web mô phỏng tiếng bàn phím cơ.", level: 4 },
  { en: "velocity", ipa: "/vəˈlɒsəti/", pos: "danh từ", vi: "vận tốc, tốc độ cao", exampleEn: "Track your typing velocity in WPM.", exampleVi: "Theo dõi vận tốc gõ chữ của bạn bằng WPM.", level: 4 },
  { en: "persistent", ipa: "/pərˈsɪstənt/", pos: "tính từ", vi: "kiên trì, bền bỉ", exampleEn: "Persistent learners climb every ladder.", exampleVi: "Người học kiên trì sẽ chinh phục mọi bảng xếp hạng.", level: 4 },

  // ================= LEVEL 5: HUYỀN THOẠI (Từ học thuật nâng cao) =================
  { en: "ubiquitous", ipa: "/juːˈbɪkwɪtəs/", pos: "tính từ", vi: "có mặt khắp mọi nơi", exampleEn: "Smartphones are ubiquitous in daily life.", exampleVi: "Điện thoại thông minh có mặt ở khắp nơi.", level: 5 },
  { en: "ephemeral", ipa: "/ɪˈfemərəl/", pos: "tính từ", vi: "chóng tàn, phù du", exampleEn: "Fame from one lucky win is ephemeral.", exampleVi: "Hào quang từ một ván ăn may rất chóng tàn.", level: 5 },
  { en: "serendipity", ipa: "/ˌserənˈdɪpəti/", pos: "danh từ", vi: "sự may mắn tình cờ", exampleEn: "Meeting great rivals was pure serendipity.", exampleVi: "Gặp được đối thủ xứng tầm là duyên may tình cờ.", level: 5 },
  { en: "ambiguous", ipa: "/æmˈbɪɡjuəs/", pos: "tính từ", vi: "mơ hồ, đa nghĩa", exampleEn: "Avoid ambiguous clues during team play.", exampleVi: "Tránh dùng gợi ý mơ hồ khi chơi đồng đội.", level: 5 },
  { en: "benevolent", ipa: "/bəˈnevələnt/", pos: "tính từ", vi: "nhân hậu, tốt bụng", exampleEn: "A benevolent mentor guides new players.", exampleVi: "Người dẫn dắt tốt bụng luôn hỗ trợ người mới.", level: 5 },
  { en: "catalyst", ipa: "/ˈkætəlɪst/", pos: "danh từ", vi: "chất xúc tác, động lực thúc đẩy", exampleEn: "Friendly rivalry acts as a catalyst.", exampleVi: "Sự cạnh tranh vui vẻ là chất xúc tác tuyệt vời.", level: 5 },
  { en: "cognitive", ipa: "/ˈkɒɡnətɪv/", pos: "tính từ", vi: "thuộc về nhận thức, tư duy", exampleEn: "Word games boost cognitive agility.", exampleVi: "Game ngôn ngữ tăng sự linh hoạt nhận thức.", level: 5 },
  { en: "consensus", ipa: "/kənˈsensəs/", pos: "danh từ", vi: "sự đồng thuận chung", exampleEn: "The lobby reached a consensus quickly.", exampleVi: "Cả phòng nhanh chóng đạt được sự đồng thuận.", level: 5 },
  { en: "diligent", ipa: "/ˈdɪlɪdʒənt/", pos: "tính từ", vi: "siêng năng, cần mẫn", exampleEn: "Diligent players earn steady mastery XP.", exampleVi: "Người chơi cần mẫn tích lũy điểm thông thạo đều.", level: 5 },
  { en: "enigma", ipa: "/ɪˈnɪɡmə/", pos: "danh từ", vi: "điều bí ẩn, câu đố khó", exampleEn: "That seven-letter word was an enigma.", exampleVi: "Từ bảy chữ cái đó đúng là một bí ẩn khó.", level: 5 },
  { en: "formidable", ipa: "/ˈfɔːrmɪdəbəl/", pos: "tính từ", vi: "đáng gờm, ấn tượng mạnh", exampleEn: "She is a formidable Challenger rival.", exampleVi: "Cô ấy là đối thủ Thách Đấu cực kỳ đáng gờm.", level: 5 },
  { en: "impeccable", ipa: "/ɪmˈpekəbəl/", pos: "tính từ", vi: "hoàn hảo không tì vết", exampleEn: "He finished with impeccable accuracy.", exampleVi: "Anh ấy về đích với độ chính xác hoàn hảo.", level: 5 },
  { en: "lucid", ipa: "/ˈluːsɪd/", pos: "tính từ", vi: "sáng suốt, dễ hiểu", exampleEn: "The Vietnamese notes make rules lucid.", exampleVi: "Giải thích tiếng Việt giúp luật chơi rất sáng rõ.", level: 5 },
  { en: "meticulous", ipa: "/məˈtɪkjʊləs/", pos: "tính từ", vi: "tỉ mỉ, cẩn trọng từng chi tiết", exampleEn: "Meticulous focus prevents silly typos.", exampleVi: "Sự tỉ mỉ giúp tránh những lỗi đánh máy ngớ ngẩn.", level: 5 },
  { en: "nostalgia", ipa: "/nɒˈstældʒə/", pos: "danh từ", vi: "nỗi hoài niệm", exampleEn: "Retro arcade sounds spark nostalgia.", exampleVi: "Âm thanh game cổ gợi lại cảm giác hoài niệm.", level: 5 },
  { en: "obsolete", ipa: "/ˌɒbsəˈliːt/", pos: "tính từ", vi: "lỗi thời", exampleEn: "Old habits become obsolete once you level up.", exampleVi: "Thói quen cũ sẽ lỗi thời khi bạn lên trình.", level: 5 },
  { en: "paradox", ipa: "/ˈpærədɒks/", pos: "danh từ", vi: "nghịch lý", exampleEn: "Slowing down to type faster feels like a paradox.", exampleVi: "Chậm lại để gõ nhanh hơn nghe như một nghịch lý.", level: 5 },
  { en: "tenacious", ipa: "/təˈneɪʃəs/", pos: "tính từ", vi: "bám trụ bền bỉ, không buông", exampleEn: "Tenacious defenders never drop their combo.", exampleVi: "Người giữ vững tinh thần không bao giờ đứt chuỗi.", level: 5 },
  { en: "unanimous", ipa: "/juːˈnænɪməs/", pos: "tính từ", vi: "nhất trí hoàn toàn", exampleEn: "The squad made a unanimous rematch vote.", exampleVi: "Cả đội nhất trí hoàn toàn bấm tái đấu.", level: 5 },
  { en: "pragmatic", ipa: "/præɡˈmætɪk/", pos: "tính từ", vi: "thực tế, thiết thực", exampleEn: "Take a pragmatic approach to hard rounds.", exampleVi: "Hãy xử lý các vòng khó một cách thực tế.", level: 5 },
  { en: "eloquent", ipa: "/ˈeləkwənt/", pos: "tính từ", vi: "lưu loát, đầy sức thuyết phục", exampleEn: "Reading daily builds eloquent English.", exampleVi: "Đọc mỗi ngày giúp nói tiếng Anh lưu loát hơn.", level: 5 },
  { en: "spontaneous", ipa: "/spɒnˈteɪniəs/", pos: "tính từ", vi: "ngẫu hứng, tự phát", exampleEn: "Spontaneous room invites are the most fun.", exampleVi: "Những kèo rủ chơi ngẫu hứng luôn vui nhất.", level: 5 },
  { en: "vigilant", ipa: "/ˈvɪdʒɪlənt/", pos: "tính từ", vi: "cảnh giác, tỉnh táo", exampleEn: "Stay vigilant during reverse color traps.", exampleVi: "Luôn tỉnh táo khi gặp bẫy đảo ngược màu.", level: 5 },
  { en: "aesthetic", ipa: "/esˈθetɪk/", pos: "tính từ", vi: "có tính thẩm mỹ cao", exampleEn: "The neon theme creates a sleek aesthetic.", exampleVi: "Giao diện neon tạo nên vẻ thẩm mỹ hiện đại.", level: 5 },
  { en: "alleviate", ipa: "/əˈliːvieɪt/", pos: "động từ", vi: "làm dịu bớt, giảm nhẹ", exampleEn: "Short breaks alleviate tired eyes.", exampleVi: "Nghỉ ngắn giúp dịu mắt hơn khi chơi lâu.", level: 5 },
  { en: "coherent", ipa: "/koʊˈhɪərənt/", pos: "tính từ", vi: "mạch lạc, chặt chẽ", exampleEn: "Keep your guesses logical and coherent.", exampleVi: "Hãy suy luận các lượt đoán thật mạch lạc.", level: 5 },
  { en: "intricate", ipa: "/ˈɪntrɪkət/", pos: "tính từ", vi: "phức tạp, tinh xảo", exampleEn: "Mythic rounds feature intricate patterns.", exampleVi: "Các vòng Huyền Thoại có quy luật rất tinh xảo.", level: 5 },
  { en: "profound", ipa: "/prəˈfaʊnd/", pos: "tính từ", vi: "sâu sắc, lớn lao", exampleEn: "A daily habit brings profound results.", exampleVi: "Thói quen mỗi ngày tạo ra kết quả sâu sắc.", level: 5 },
  { en: "scrutinize", ipa: "/ˈskruːtənaɪz/", pos: "động từ", vi: "xem xét, soi xét kỹ lưỡng", exampleEn: "Scrutinize every yellow tile clue.", exampleVi: "Soi kỹ từng manh mối ô màu vàng nhé.", level: 5 },
  { en: "versatility", ipa: "/ˌvɜːrsəˈtɪləti/", pos: "danh từ", vi: "sự đa tài, linh hoạt", exampleEn: "Top All-Rounders show true versatility.", exampleVi: "Top toàn diện chứng minh khả năng đa tài.", level: 5 },
];

const MEANING_LOOKUP = new Map<string, VocabItem>();
for (const item of BILINGUAL_VOCAB) {
  MEANING_LOOKUP.set(item.en.toLowerCase(), item);
}

export function lookupVietnameseMeaning(word: string): VocabItem | undefined {
  return MEANING_LOOKUP.get(word.toLowerCase().trim());
}

export function getVocabPool(difficulty: DifficultyLevel): VocabItem[] {
  const exact = BILINGUAL_VOCAB.filter((v) => v.level === difficulty);
  if (exact.length >= 12) return exact;
  return BILINGUAL_VOCAB;
}

export interface FlashVocabQuestion {
  index: number;
  vocab: VocabItem;
  direction: "en2vi" | "vi2en";
  promptText: string;
  options: { label: string; isCorrect: boolean }[];
}

export function generateFlashVocabQuestions(
  seed: number,
  difficulty: DifficultyLevel,
  count = 15
): FlashVocabQuestion[] {
  const rng = mulberry32(seed + difficulty * 541);
  const pool = [...getVocabPool(difficulty)];

  // Deterministic Fisher-Yates shuffle
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const chosen = pool.slice(0, Math.min(count, pool.length));
  return chosen.map((vocab, index) => {
    const reverse = difficulty >= 5 && index % 3 === 2;
    const direction: "en2vi" | "vi2en" = reverse ? "vi2en" : "en2vi";
    const others = BILINGUAL_VOCAB.filter(
      (v) => v.en !== vocab.en && v.vi !== vocab.vi
    );
    // Prefer distractors from same tier or adjacent tier
    const tierOthers = others.filter(
      (v) => Math.abs(v.level - difficulty) <= 1
    );
    const source = tierOthers.length >= 10 ? tierOthers : others;
    const pickedDistractors: VocabItem[] = [];
    const usedLabels = new Set<string>([direction === "en2vi" ? vocab.vi : vocab.en]);

    let guard = 0;
    while (pickedDistractors.length < 3 && guard < 80) {
      guard++;
      const cand = source[Math.floor(rng() * source.length)];
      const lbl = direction === "en2vi" ? cand.vi : cand.en;
      if (!usedLabels.has(lbl)) {
        usedLabels.add(lbl);
        pickedDistractors.push(cand);
      }
    }

    const opts = [
      { label: direction === "en2vi" ? vocab.vi : vocab.en, isCorrect: true },
      ...pickedDistractors.map((d) => ({
        label: direction === "en2vi" ? d.vi : d.en,
        isCorrect: false,
      })),
    ];

    for (let i = opts.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [opts[i], opts[j]] = [opts[j], opts[i]];
    }

    return {
      index,
      vocab,
      direction,
      promptText: direction === "en2vi" ? vocab.en : vocab.vi,
      options: opts,
    };
  });
}

export interface WordMatchBoard {
  boardIndex: number;
  items: VocabItem[];
  leftCards: { id: string; text: string; ipa: string; vocab: VocabItem }[];
  rightCards: { id: string; text: string; pos: string; vocab: VocabItem }[];
}

export function generateWordMatchBoards(
  seed: number,
  difficulty: DifficultyLevel,
  boardCount = 3
): WordMatchBoard[] {
  const rng = mulberry32(seed + difficulty * 811 + 19);
  const pairsPerBoard = Math.min(8, 3 + difficulty); // Lv1=4, Lv2=5, Lv3=6, Lv4=7, Lv5=8
  const pool = [...getVocabPool(difficulty)];

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const boards: WordMatchBoard[] = [];
  for (let b = 0; b < boardCount; b++) {
    const slice: VocabItem[] = [];
    for (let k = 0; k < pairsPerBoard; k++) {
      slice.push(pool[(b * pairsPerBoard + k) % pool.length]);
    }
    const leftCards = slice.map((v, idx) => ({
      id: `${b}-${idx}-${v.en}`,
      text: v.en,
      ipa: v.ipa,
      vocab: v,
    }));
    const rightCards = slice.map((v, idx) => ({
      id: `${b}-${idx}-${v.en}`,
      text: v.vi,
      pos: v.pos,
      vocab: v,
    }));
    // Shuffle right column independently
    for (let i = rightCards.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [rightCards[i], rightCards[j]] = [rightCards[j], rightCards[i]];
    }
    boards.push({ boardIndex: b, items: slice, leftCards, rightCards });
  }
  return boards;
}

export interface TerritoryTile {
  index: number;
  en: string;
  ipa: string;
  pos: string;
  vi: string;
  exampleEn: string;
  exampleVi: string;
  options: string[];
  correctIdx: number;
  isCrown: boolean;
  ownerId: string | null;
  ownerColor: string | null;
  ownerEmoji: string | null;
  ownerName: string | null;
}

export const BINGO_LINES: number[][] = [
  // 5 horizontal rows
  [0, 1, 2, 3, 4],
  [5, 6, 7, 8, 9],
  [10, 11, 12, 13, 14],
  [15, 16, 17, 18, 19],
  [20, 21, 22, 23, 24],
  // 5 vertical cols
  [0, 5, 10, 15, 20],
  [1, 6, 11, 16, 21],
  [2, 7, 12, 17, 22],
  [3, 8, 13, 18, 23],
  [4, 9, 14, 19, 24],
  // 2 diagonals
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20],
];

export function generateTerritoryBoard(
  seed: number,
  difficulty: DifficultyLevel
): TerritoryTile[] {
  const rng = mulberry32(seed + difficulty * 631 + 77);
  const primary = [...BILINGUAL_VOCAB.filter((v) => v.level === difficulty)];
  const secondary = [
    ...BILINGUAL_VOCAB.filter((v) => v.level !== difficulty),
  ].sort((a, b) => Math.abs(a.level - difficulty) - Math.abs(b.level - difficulty));

  const shuffle = <T,>(arr: T[]) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  };

  shuffle(primary);
  const picked: VocabItem[] = [];
  const used = new Set<string>();
  for (const v of [...primary, ...secondary]) {
    if (picked.length >= 25) break;
    if (!used.has(v.en)) {
      used.add(v.en);
      picked.push(v);
    }
  }
  shuffle(picked);

  return picked.map((vocab, index) => {
    const others = BILINGUAL_VOCAB.filter(
      (o) => o.en !== vocab.en && o.vi !== vocab.vi
    );
    const distractors: string[] = [];
    const usedVi = new Set<string>([vocab.vi]);
    let guard = 0;
    while (distractors.length < 3 && guard < 80) {
      guard++;
      const c = others[Math.floor(rng() * others.length)];
      if (!usedVi.has(c.vi)) {
        usedVi.add(c.vi);
        distractors.push(c.vi);
      }
    }
    const opts = [vocab.vi, ...distractors];
    shuffle(opts);
    const correctIdx = opts.indexOf(vocab.vi);
    return {
      index,
      en: vocab.en,
      ipa: vocab.ipa,
      pos: vocab.pos,
      vi: vocab.vi,
      exampleEn: vocab.exampleEn,
      exampleVi: vocab.exampleVi,
      options: opts,
      correctIdx,
      isCrown: index === 12,
      ownerId: null,
      ownerColor: null,
      ownerEmoji: null,
      ownerName: null,
    };
  });
}

export function generateTugQuestions(
  seed: number,
  difficulty: DifficultyLevel,
  count = 50
): FlashVocabQuestion[] {
  const out: FlashVocabQuestion[] = [];
  let batch = 0;
  while (out.length < count) {
    const d = ((((difficulty - 1 + (batch === 0 ? 0 : batch)) % 5) + 1) as DifficultyLevel);
    const chunk = generateFlashVocabQuestions(seed + batch * 1009, d, 25);
    out.push(...chunk);
    batch++;
  }
  return out.slice(0, count).map((q, idx) => ({ ...q, index: idx }));
}

