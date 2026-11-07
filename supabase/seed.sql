-- Couple Date & Memory Board Seed Data
-- Seed: supabase/seed.sql

-- 1. Fixed Partners Seed
INSERT INTO partners (id, display_name, email, avatar_url, catchphrase, pin_hash)
VALUES
  (
    'partner_a',
    'Anh Yêu',
    'anh@couple.vn',
    '/chars/partner_a.png',
    'Hôm nay muốn đi đâu nào em ơi? ✨',
    '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4'
  ),
  (
    'partner_b',
    'Em Yêu',
    'em@couple.vn',
    '/chars/partner_b.png',
    'Đang thèm ăn đồ ngon và đi chơi đây! 🌸',
    '5994471abb01112afcc18159f6cc74b4f511b99806da59b3caf5a9c173cacfc5'
  )
ON CONFLICT (id) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  email = EXCLUDED.email,
  avatar_url = EXCLUDED.avatar_url,
  catchphrase = EXCLUDED.catchphrase,
  pin_hash = EXCLUDED.pin_hash,
  updated_at = timezone('utc', now());

-- 2. Default Theme Settings
INSERT INTO theme_settings (
  id,
  palette_preset,
  custom_vars,
  mascot_pack,
  ribbon_text,
  font_pair,
  apply_scope,
  low_score_threshold
)
VALUES (
  'global',
  'warm_sun',
  '{}'::jsonb,
  'elements',
  'ANH ♥ EM  ✦  OUR DATE BOARD',
  'playful',
  'both',
  6.0
)
ON CONFLICT (id) DO UPDATE SET
  palette_preset = EXCLUDED.palette_preset,
  custom_vars = EXCLUDED.custom_vars,
  mascot_pack = EXCLUDED.mascot_pack,
  ribbon_text = EXCLUDED.ribbon_text,
  font_pair = EXCLUDED.font_pair,
  apply_scope = EXCLUDED.apply_scope,
  low_score_threshold = EXCLUDED.low_score_threshold,
  updated_at = timezone('utc', now());

-- 3. 60 Random Events Bank (10 items per Intimacy Level: serious, relax, chill, cocktail, travel, spicy_30)
INSERT INTO random_events_bank (id, level, type, prompt_text)
VALUES
  -- serious (Date nghiêm túc)
  ('ev-ser-01', 'serious', 'question', 'Điều gì ở đối phương trong tuần qua làm bạn cảm thấy ấm lòng và biết ơn nhất?'),
  ('ev-ser-02', 'serious', 'question', 'Mục tiêu hoặc ước mơ lớn nhất mà hai đứa muốn cùng nhau đạt được trong năm tới là gì?'),
  ('ev-ser-03', 'serious', 'question', 'Có khoảnh khắc nào gần đây bạn thấy cần được đối phương lắng nghe hoặc chia sẻ nhiều hơn không?'),
  ('ev-ser-04', 'serious', 'selfie', 'Cùng tựa trán vào nhau, nhắm mắt nhẹ và chụp một tấm selfie thật dịu dàng nhé.'),
  ('ev-ser-05', 'serious', 'selfie', 'Nắm chặt tay nhau đặt lên bàn tiệc/ly nước và chụp một bức ảnh kỷ niệm ấm áp.'),
  ('ev-ser-06', 'serious', 'selfie', 'Nhờ người xung quanh hoặc tự canh góc chụp hai đứa đang trò chuyện say sưa.'),
  ('ev-ser-07', 'serious', 'challenge', 'Nắm tay đối phương và nói ra 3 phẩm chất bạn trân trọng nhất ở người ấy.'),
  ('ev-ser-08', 'serious', 'challenge', 'Dành 1 phút nhìn thẳng vào mắt nhau không nói lời nào, chỉ cảm nhận sự hiện diện của nhau.'),
  ('ev-ser-09', 'serious', 'challenge', 'Trao một cái ôm thật chặt kéo dài ít nhất 20 giây giữa không gian hẹn hò.'),
  ('ev-ser-10', 'serious', 'question', 'Nếu có một điều bạn mong đối phương yên tâm tuyệt đối về tình cảm của bạn, đó là gì?'),

  -- relax (Relax day)
  ('ev-rel-01', 'relax', 'question', 'Điều gì đang khiến bạn cảm thấy hơi căng thẳng gần đây và bạn muốn được xoa dịu như thế nào?'),
  ('ev-rel-02', 'relax', 'question', 'Một ngày nghỉ ngơi hoàn hảo lý tưởng nhất trong tưởng tượng của bạn sẽ diễn ra ra sao?'),
  ('ev-rel-03', 'relax', 'question', 'Món ăn hoặc đồ uống nào làm tâm trạng bạn lập tức trở nên dễ chịu nhất?'),
  ('ev-rel-04', 'relax', 'selfie', 'Chụp một bức ảnh hai đứa đang làm mặt ngố hoặc cười tít mắt thoải mái nhất.'),
  ('ev-rel-05', 'relax', 'selfie', 'Selfie cùng đồ uống hoặc món tráng miệng yêu thích trong tư thế relax hết nấc.'),
  ('ev-rel-06', 'relax', 'selfie', 'Chụp lại góc bóng nắng hoặc khung cảnh yên bình nơi hai đứa đang cùng dừng chân.'),
  ('ev-rel-07', 'relax', 'challenge', 'Massage nhẹ vai hoặc xoa tay cho đối phương trong 2 phút để xua tan mệt mỏi.'),
  ('ev-rel-08', 'relax', 'challenge', 'Cùng hít thở sâu 3 nhịp và buông bỏ hết mọi suy nghĩ về công việc ngay bây giờ.'),
  ('ev-rel-09', 'relax', 'challenge', 'Khen một chi tiết nhỏ trên trang phục hoặc nụ cười của đối phương hôm nay.'),
  ('ev-rel-10', 'relax', 'question', 'Bài hát nào mỗi khi nghe làm bạn cảm thấy bình yên và nhớ về người kia nhất?'),

  -- chill (Chill day)
  ('ev-chi-01', 'chill', 'question', 'Kỷ niệm đi dạo hoặc đi cà phê nào giữa hai đứa làm bạn nhớ mãi không quên?'),
  ('ev-chi-02', 'chill', 'question', 'Nếu được chọn một thói quen nhỏ đáng yêu của đối phương, bạn thích nhất thói quen nào?'),
  ('ev-chi-03', 'chill', 'question', 'Nếu bây giờ hai đứa được dịch chuyển tới một góc quán quen yên tĩnh, bạn chọn nơi nào?'),
  ('ev-chi-04', 'chill', 'selfie', 'Selfie check-in góc quán chill với hai bàn tay tạo hình trái tim nhỏ.'),
  ('ev-chi-05', 'chill', 'selfie', 'Chụp một tấm ảnh ngược sáng hoặc phản chiếu qua gương quán thật nghệ thuật.'),
  ('ev-chi-06', 'chill', 'selfie', 'Tự sướng khoe outfit hẹn hò dạo phố hôm nay của hai đứa.'),
  ('ev-chi-07', 'chill', 'challenge', 'Đổi điện thoại cho nhau chọn một bài hát chill để cả hai cùng nghe.'),
  ('ev-chi-08', 'chill', 'challenge', 'Đút cho nhau một miếng bánh hoặc nhấp chung một ngụm trà thật tình cảm.'),
  ('ev-chi-09', 'chill', 'challenge', 'Thì thầm vào tai đối phương một biệt danh bí mật chỉ hai đứa biết.'),
  ('ev-chi-10', 'chill', 'question', 'Bạn cảm thấy hai đứa giống nhau nhất ở điểm nào và bù trừ nhau tốt nhất ở điểm nào?'),

  -- cocktail (Cocktail day)
  ('ev-cok-01', 'cocktail', 'question', 'Ấn tượng đầu tiên của bạn về đối phương trong lần đầu gặp gỡ có men say hoặc bất ngờ nào?'),
  ('ev-cok-02', 'cocktail', 'question', 'Khoảnh khắc nào làm bạn nhận ra mình đã thực sự say đắm người ấy không lối thoát?'),
  ('ev-cok-03', 'cocktail', 'question', 'Nếu vị tình yêu của hai đứa là một ly cocktail, nó sẽ mang hương vị gì?'),
  ('ev-cok-04', 'cocktail', 'selfie', 'Cụng ly cocktail/mocktail dưới ánh đèn mờ ảo và chụp lại khoảnh khắc lấp lánh.'),
  ('ev-cok-05', 'cocktail', 'selfie', 'Selfie má kề má với ánh mắt ánh lên nét tinh nghịch, lãng mạn.'),
  ('ev-cok-06', 'cocktail', 'selfie', 'Chụp bóng lưng hoặc bàn tay đang đan vào nhau trên quầy bar.'),
  ('ev-cok-07', 'cocktail', 'challenge', 'Thử nhấp một ngụm từ ly của đối phương và đoán xem ly đó có thành phần gì.'),
  ('ev-cok-08', 'cocktail', 'challenge', 'Nói ra một lời thú nhận đáng yêu mà bạn chưa từng kể trước đây khi có chút men say.'),
  ('ev-cok-09', 'cocktail', 'challenge', 'Chạm nhẹ đầu mũi vào nhau trong 10 giây và mỉm cười.'),
  ('ev-cok-10', 'cocktail', 'question', 'Điều quyến rũ nhất ở đối phương tối nay khiến bạn không thể rời mắt là gì?'),

  -- travel (Du lịch)
  ('ev-trv-01', 'travel', 'question', 'Chuyến đi xa nào cùng nhau mà bạn muốn lên kế hoạch thực hiện sớm nhất?'),
  ('ev-trv-02', 'travel', 'question', 'Khoảnh khắc lạc đường hay sự cố bất ngờ nào trong những chuyến đi lại trở thành kỷ niệm vui nhất?'),
  ('ev-trv-03', 'travel', 'question', 'Nếu có thể cùng nhau sống ở một thị trấn nhỏ hoặc thành phố biển trong 1 tháng, bạn chọn nơi nào?'),
  ('ev-trv-04', 'travel', 'selfie', 'Selfie toàn cảnh với hậu cảnh là con đường, danh lam hoặc bầu trời nơi hai đứa ghé qua.'),
  ('ev-trv-05', 'travel', 'selfie', 'Chụp một tấm hình nhảy cẫng hoặc tạo dáng siêu nhí nhố giữa chuyến phiêu lưu.'),
  ('ev-trv-06', 'travel', 'selfie', 'Chụp lại vé tàu/xe hoặc bàn đồ ăn đặc sản địa phương cùng hai khuôn mặt háo hức.'),
  ('ev-trv-07', 'travel', 'challenge', 'Hỏi người dân địa phương gợi ý một quán ăn ẩn mình mà chỉ người bản địa biết.'),
  ('ev-trv-08', 'travel', 'challenge', 'Chọn mua cho đối phương một món quà lưu niệm nhỏ bất kỳ mang đậm dấu ấn nơi này.'),
  ('ev-trv-09', 'travel', 'challenge', 'Cõng hoặc ôm bế đối phương quay một vòng (nếu không gian phù hợp và an toàn).'),
  ('ev-trv-10', 'travel', 'question', 'Món đồ gì của đối phương mà trong mọi chuyến đi bạn luôn phải nhắc mang theo?'),

  -- spicy_30 (30 sắc thái)
  ('ev-spi-01', 'spicy_30', 'question', 'Hành động cử chỉ thân mật nào của đối phương làm bạn tan chảy hoặc tim đập nhanh nhất?'),
  ('ev-spi-02', 'spicy_30', 'question', 'Nếu tối nay được toàn quyền yêu cầu đối phương chiều một điều bất ngờ, bạn muốn gì?'),
  ('ev-spi-03', 'spicy_30', 'question', 'Điều bí mật nào về sở thích thân mật mà bạn muốn hai đứa cùng thử khám phá?'),
  ('ev-spi-04', 'spicy_30', 'selfie', 'Chụp một bức ảnh cận cảnh môi kề môi hoặc vết son/dấu ấn tình yêu thật quyến rũ.'),
  ('ev-spi-05', 'spicy_30', 'selfie', 'Selfie ánh nhìn đắm đuối đầy mê hoặc dành cho đối phương qua camera trước.'),
  ('ev-spi-06', 'spicy_30', 'selfie', 'Chụp hai bàn chân đan vào nhau hoặc hai bàn tay nắm chặt dưới gối/bàn.'),
  ('ev-spi-07', 'spicy_30', 'challenge', 'Thì thầm vào vành tai đối phương một lời khen nóng bỏng nhất về cơ thể hoặc sức hút của người ấy.'),
  ('ev-spi-08', 'spicy_30', 'challenge', 'Hôn nhẹ lên trán, sau đó lên mũi, hai bên má và dừng lại ở môi thật chậm rãi.'),
  ('ev-spi-09', 'spicy_30', 'challenge', 'Giữ tay đối phương đặt lên ngực mình để người ấy cảm nhận nhịp tim đang đập rộn ràng.'),
  ('ev-spi-10', 'spicy_30', 'question', 'Trang phục hoặc phong cách nào của đối phương làm bạn cảm thấy bị lôi cuốn nhất?')
ON CONFLICT (id) DO UPDATE SET
  level = EXCLUDED.level,
  type = EXCLUDED.type,
  prompt_text = EXCLUDED.prompt_text;
