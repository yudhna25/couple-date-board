# Thư viện khung truyện manga (world anime)

Nguồn: spec `2026-11-18-manga-page-grammar-design.md`, mục 4bis và 4ter. Họa sĩ là Codex (`gpt-6.2-sol`, xhigh). Claude duyệt từng tranh. Jue có thể thêm bộ tranh mới bằng `scripts/add-panel-set.mjs`.

## Hợp đồng phong cách manga (bắt buộc, Jue yêu cầu ngày 18/11)

**Vì sao có mục này.** Đợt 2–3 có nhiều tranh lọt qua dù tô xám mượt như ảnh chụp đen trắng: tay đan nhau, ôm trong khách sạn, đi dạo bờ biển, hai đôi chân. Nguyên nhân là Claude chỉ soát nội dung, không soát nét vẽ. Từ nay một tranh **chỉ được vào thư viện khi qua cả hai cổng** dưới đây.

**Cổng 1 · Đo tự động** bằng `stylemetric`:
- `edge%` ≥ 10: tỉ lệ nét mực sắc.
- `smoothMid%` ≤ 8: tỉ lệ mảng xám chuyển mượt.
- Chuẩn được lấy từ các trang manga Jue gửi. Ở các trang đó, `edge%` từ 11,5 đến 22,2 và `smoothMid%` hầu hết dưới 5. Tranh bị Jue chê có `edge%` từ 5,7 đến 9.

**Cổng 2 · Soát bằng mắt**, đặt cạnh `style-manga-1/2.webp` (trang manga Jue gửi). Đủ cả 8 điều:
1. **Nét trước.** Mọi hình đều có viền mực đen sắc, nét G-pen có đậm nhạt. Tóc vẽ bằng sợi mực, chừa vệt sáng trắng, không tô xám.
2. **Xám chỉ là tông chấm hoặc gạch nét.** Tông chấm phẳng, đều, có mép rõ, tối đa 2–3 mật độ; nếu chuyển độ thì bằng chấm to nhỏ dần.
3. **Cấm hoàn toàn:** airbrush, cọ mềm, xám chuyển mượt, đổ bóng kiểu ảnh, hạt film, mờ hậu cảnh, bokeh, quầng sáng ống kính, và chất liệu tả thực (lỗ chân lông, nhung, kim loại bóng loáng).
4. **Giá trị sáng tối.** Giấy trắng chiếm phần lớn; đen đặc (ベタ) dùng cho tóc, mảng tối của quần áo và cảnh đêm.
5. **Mặt sạch.** Mặt giữ trắng, gần như không phủ tông; má hồng vẽ bằng gạch chéo (斜線), không tô xám.
6. **Nền vẽ bằng nét.** Nền dựng bằng nét thước và phối cảnh. Trời để trắng, phủ tông phẳng hoặc vẽ vạch hiệu ứng, không có trời kiểu ảnh.
7. **Ánh sáng bằng nét.** Ánh sáng thể hiện bằng vùng trắng chừa lại và vạch hiệu ứng, không dùng quầng sáng.
8. **Nhân vật đúng tuổi.** Hai bạn là người lớn ngoài 20, mặc đồ đi hẹn bình thường. Không mặc đồng phục học sinh.

Tranh trượt một cổng là vẽ lại, không có ngoại lệ. Script `add-panel-set` cũng chạy Cổng 1 với bộ tranh Jue tự thêm.

## Quy ước chung cho mọi tranh

**Phong cách.** Trang manga in: nét G-pen, mảng đen đặc (ベタ), tông chấm, gạch nét.
- Chỉ dùng đen trắng. Ngoại lệ duy nhất là chiếc nơ đỏ rượu của Minthư (#8E1F33).
- Không có chữ, bóng thoại, chữ hiệu ứng, viền khung hay chữ ký.
- Tranh phủ kín khung từ mép tới mép.

**Nhân vật.** Giữ đúng mẫu theo các file `ref-minthu.png`, `ref-jue.png` và `ref-selfie.png`.

| Nhân vật | Đặc điểm cần giữ |
| --- | --- |
| Minthư | Tóc đen dài, mái thẳng, nơ đỏ bên trái |
| Jue | Tóc ngắn rối, kính gọng chữ nhật đen, một khuyên ở tai TRÁI, cằm V |

**Ba cỡ cảnh trong mỗi nhóm:**

| Mã | Cỡ cảnh | Kích thước | Vùng trống (để đặt chữ) |
| --- | --- | --- | --- |
| `wide` | Cảnh rộng giới thiệu nơi chốn (引き hoặc 俯瞰) | 1536×1024 | Góc trên trái, 40% × 35% |
| `insert` | Đặc tả bàn tay hoặc đồ vật (手元・小物) | 1024×1024 | Không có mặt người |
| `close` | Cận cảm xúc (寄り) | 1024×1024 | 30% một bên |

**Khung lớn 大ゴマ** (`tall`, 1024×1536, góc アオリ). Chỉ vẽ cho nhóm có thể làm chặng chính. Một phần ba phía dưới là tông xám yên để đặt chữ.

**Gắn nhóm theo loại buổi hẹn.** Nhóm `romance` chỉ được chọn khi buổi hẹn là "30 sắc thái" (`spicy_30`). Nhóm `rooftop-bar` ưu tiên cho "Cocktail day".

## Nhóm hoạt động

Từ khóa so khớp với tên chặng và địa điểm, không phân biệt dấu và hoa thường.

| id | Nhóm | Từ khóa | wide | insert | close |
| --- | --- | --- | --- | --- | --- |
| fine-dining | Fine dining | fine dining, nhà hàng, steak, bít tết, rượu vang, wine, omakase, set menu | Bàn nến trong nhà hàng sang, cửa kính nhìn ra thành phố đêm | Hai ly vang chạm nhau | Minthư váy dạ tiệc mỉm cười qua ánh nến |
| meal | Ăn quán | ăn, quán, bún, phở, cơm, mì, bánh | Quán ăn vỉa hè buổi trưa | Hai tô bún và đôi đũa | Minthư phồng má nhai (đã có) |
| hotpot-bbq | Lẩu, nướng, buffet | lẩu, nướng, bbq, buffet, hotpot | Bàn lẩu nghi ngút khói | Kẹp gắp thịt trên vỉ nướng | Jue thổi nguội miếng ăn đưa cho Minthư |
| cafe | Cà phê, trà sữa | cà phê, cafe, coffee, trà sữa, trà, highlands, phúc long | Góc quán cà phê cạnh cửa sổ | Hai ly latte art | Minthư ngậm ống hút nhìn trộm Jue |
| night-market | Ăn vặt, chợ đêm | ăn vặt, chợ đêm, phố đi bộ, xiên | Chợ đêm đèn lồng | Xiên que trên tay | Hai đứa chia nhau một món |
| cinema | Xem phim | phim, rạp, cgv, lotte, galaxy, bhd, cinema | Rạp tối, màn hình sáng (đã có) | Hai tay chạm nhau trong hộp bỏng ngô | Jue đỏ mặt (vẽ lại) |
| museum | Bảo tàng, triển lãm | bảo tàng, triển lãm, gallery, exhibition | Sảnh cột cao (khung tall, vẽ lại) | Hai tay cầm vé (vẽ lại) | Đôi mắt lấp lánh (đã có) |
| shopping | Mua sắm | mua sắm, shopping, vincom, aeon, mall, trung tâm thương mại | Thang cuốn trong trung tâm thương mại | Túi mua sắm | Minthư thử mũ trước gương, Jue đứng sau |
| park | Công viên, đi dạo | công viên, đi dạo, dạo, hồ, bờ kè, sông | Hai bạn ngồi nhìn từ sau lưng (đã có) | Hai bàn tay đan nhau (vẽ lại) | Đi bên nhau, góc nghiêng |
| beach | Biển | biển, bãi, vũng tàu, nha trang, đà nẵng, phú quốc, quy nhơn, sea | Bóng hai bạn trên biển lúc hoàng hôn | Hai đôi chân và dấu chân trong sóng | Minthư đội mũ cói, tóc bay trong gió biển |
| ride | Đi xe máy | đón, chở, xe máy, đi xe, về nhà | Phố nhìn từ trên cao (đã có) | Tay níu áo (vẽ lại) | Má Minthư áp lưng Jue, đội mũ bảo hiểm |
| travel | Đi xa | du lịch, sân bay, máy bay, xe khách, tàu, đà lạt, sapa, homestay | Cửa kính sân bay nhìn ra máy bay | Hai cuốn hộ chiếu và thẻ lên máy bay | Ngủ gục vai nhau trên xe |
| stay | Khách sạn, resort | khách sạn, resort, check-in, villa | Phòng khách sạn nhìn ra thành phố đêm | Thẻ phòng trên bàn | Nằm cạnh nhau trò chuyện (kín đáo) |
| music | Karaoke, concert | karaoke, hát, concert, nhạc, live, show | Biển gậy phát sáng trong concert | Micro trong tay | Minthư hát hết mình (hài hước) |
| play | Game, khu vui chơi | game, arcade, khu vui chơi, gắp thú, đu quay, công viên giải trí | Vòng đu quay lúc chiều | Máy gắp thú ôm được con gấu | Hai đứa reo hò |
| photo | Chụp ảnh | chụp ảnh, photobooth, studio, photo | Rèm buồng chụp ảnh | Dải ảnh 4 tấm | Hai đứa tạo dáng tim |
| active | Thể thao, trekking | thể thao, gym, bơi, cầu lông, trekking, leo núi, chạy | Đường mòn lên núi | Dây giày sneaker | Đập tay mồ hôi nhễ nhại |
| home | Ở nhà, nấu ăn | ở nhà, nấu ăn, nấu, netflix, nhà | Bếp ấm buổi tối | Dao thái rau trên thớt | Đút cho nhau nếm thử |
| spa | Spa, nghỉ ngơi | spa, massage, gội đầu, nghỉ, ngủ, thư giãn | Phòng spa có khăn và nến | Hai miếng mặt nạ | Mặt mãn nguyện, mắt lim dim |
| rooftop-bar | Rooftop, bar, ngắm đêm | rooftop, bar, cocktail, pub, ngắm đêm, sky | Sân thượng thành phố đêm | Hai ly cocktail | Ánh mắt Jue trong ánh đèn đêm |
| festival | Lễ hội, pháo hoa | lễ hội, pháo hoa, countdown, tết, trung thu, noel, giáng sinh | Pháo hoa trên sông | Que pháo bông | Hai gương mặt sáng ánh pháo hoa |
| anniversary | Kỷ niệm, sinh nhật, quà | kỷ niệm, anniversary, sinh nhật, quà, bất ngờ, cầu hôn, valentine | Phòng bóng bay, nến và bánh kem | Hộp nhẫn hoặc hộp quà thắt nơ | Minthư rưng rưng hạnh phúc |
| romance | "30 sắc thái" (chỉ cho `spicy_30`) | (theo loại buổi hẹn, không theo từ khóa) | Ôm từ sau bên cửa sổ phòng khách sạn ban đêm, Jue mặc sơ mi mở cúc | Hai bàn tay đan trên ga giường | Suýt chạm môi, hơi thở gần |

Nhóm `romance` gợi cảm nhưng kín đáo: không khoả thân, không mô tả tình dục. Cảm xúc được dựng bằng khoảng cách, ánh sáng và bàn tay.

## Bộ cảm xúc dùng chung (`emotion`)

Dùng cho mọi chặng, và lấp chỗ khi nhóm thiếu tranh.

| Tranh | Ghi chú |
| --- | --- |
| Đôi mắt lấp lánh | Đã có |
| Jue đỏ mặt | Vẽ lại |
| Hai đứa cười to | |
| Chạm trán nhau | |
| Ôm từ phía sau | |
| Bóng hai bạn trước hoàng hôn | |
| Bầu trời mây (cảnh chuyển) | |
| Đường chân trời thành phố (cảnh chuyển) | |
| Che chung ô dưới mưa | |
| Minthư cười trên nền hoa | Nền trừu tượng |
| Jue cười trên nền lấp lánh | Nền trừu tượng |
| Minthư dỗi | Chibi |
| Jue hoảng | Chibi |
| Hai bạn đi xa nhìn từ sau lưng | |
| Hai bàn tay nắm nhau | Đã có |

## Thứ tự vẽ

1. **Đợt 1:** vẽ lại 4 tranh đặc tả, Jue đỏ mặt và khung bảo tàng (đang vẽ).
2. **Đợt 2:** các nhóm Jue nêu là `romance`, `anniversary`, `fine-dining`, `beach`, cùng 6 tranh cảm xúc.
3. **Đợt 3:** `cafe`, `hotpot-bbq`, `night-market`, `shopping`, `travel`, `stay`, `rooftop-bar`.
4. **Đợt 4:** các nhóm còn lại và phần còn lại của bộ cảm xúc.

Mỗi đợt tối đa 12 tranh. Claude duyệt từng tranh: đúng mặt, đúng giải phẫu bàn tay, đúng vùng trống.
