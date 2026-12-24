import { Subject, Quiz } from '../types';

export interface PreloadedBook {
  seedId: string;
  subject: Subject;
  quizzes: Quiz[];
}

export const PRELOADED_BOOKS: PreloadedBook[] = [
  {
    seedId: 'book-tin-dung-ngan-hang-cau-34-100-v1',
    subject: {
      id: 'book-tin-dung-ngan-hang',
      name: 'Tín dụng Ngân hàng',
      icon: 'briefcase-outline',
      color: '#C66E4E',
      createdAt: 1796240000000,
    },
    quizzes: [
      {
        id: 'quiz-tin-dung-cau-34-100',
        subjectId: 'book-tin-dung-ngan-hang',
        title: 'Bài tập Tín dụng NHTM (Câu 34 – 100)',
        description:
          '67 câu hỏi tình huống thẩm định tín dụng, hạn mức tín dụng, cho vay dự án đầu tư, chiết khấu & phân loại nợ (chưa gắn đáp án).',
        timeLimitMinutes: 90,
        defaultMode: 'practice',
        shuffleQuestions: false,
        shuffleOptions: false,
        questions: [
  {
    "id": "tdnh_q_34",
    "type": "multiple_choice",
    "content": "Câu 34: NHTM A nhận được hồ sơ vay vốn ngắn hạn cho nhu cầu vốn lưu động (VLĐ) năm N+1 của Công ty cổ phần Thanh Hà, hình thức vay theo hạn mức tín dụng, duy trì trong 6 tháng. Hồ sơ trình bày như sau:\nI. Kế hoạch kinh doanh 6 tháng đầu năm N+1:\n1. Nhu cầu VLĐ tăng thêm 60% so với VLĐ hiện có cuối năm N.\n2. Đầu tư thêm vào máy móc thiết bị bằng nguồn vốn chủ sở hữu 3 tỷ đồng.\n3. Nợ vay dài hạn và nợ ngắn hạn năm N chưa phải trả trong 6 tháng năm N+1.\nII. Bảng cân đối kế toán cuối năm N (tóm tắt):\nĐV: triệu đồng\n[Bảng cân đối kế toán cuối năm N — ĐV: triệu đồng]\n• TÀI SẢN (Tổng cộng: 27.000):\n  A. Tài sản ngắn hạn (VLĐ): 9.000\n  B. Tài sản dài hạn (VCĐ): 18.000\n    1. Nguyên giá: 22.000\n    2. Khấu hao lũy kế: (4.000)\n• NGUỒN VỐN (Tổng cộng: 27.000):\n  A. Nợ phải trả: 7.000\n    1. Nợ ngắn hạn: 5.000\n    2. Vay dài hạn: 2.000\n  B. Vốn chủ sở hữu: 20.000\nIII. NHTM A phân tích phương án kinh doanh năm N+1:\n- Công ty xếp hạng tín nhiệm AA, có thể cho vay bảo đảm bằng tài sản hình thành từ vốn vay.\n- Mặt hàng kinh doanh của Công ty có thị trường tốt, chi phí kinh doanh tính toán có cơ sở, hợp lý.\n- Công ty có nợ ngắn hạn cũ (5.000 triệu đồng trong Bảng cân đối kế toán), có thể tiếp tục chuyển sang năm N+1 sử dụng cho nhu cầu VLĐ như năm trước.\nYêu cầu: Xác định hạn mức tín dụng tối đa mà Ngân hàng có thể cho Công ty vay trong 6 tháng đầu năm N+1, nếu Công ty cần vay 100% nhu cầu VLĐ còn thiếu.",
    "options": [
      {
        "id": "A",
        "text": "13.400 trđ"
      },
      {
        "id": "B",
        "text": "8.400 trđ"
      },
      {
        "id": "C",
        "text": "9.400 trđ"
      },
      {
        "id": "D",
        "text": "10.400 trđ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_35",
    "type": "multiple_choice",
    "content": "Câu 35: Một NHTM nhận được dự án vay vốn của một Công ty độc lập thuộc Tổng Công ty để vay dài hạn phát triển kinh doanh như sau:\n1. Tóm tắt dự án:\n- Tên dự án: Dự án xây dựng nhà xưởng và lắp đặt thiết bị sản xuất vật liệu xây dựng\n- Mục tiêu dự án: Sản xuất vật liệu xây dựng cung cấp cho các khu công nghiệp\n- Tổng vốn đầu tư: 120 tỷ đồng, trong đó 100 tỷ để xây dựng nhà xưởng và mua sắm thiết bị (TSCĐ), 20 tỷ là các chi phí khác.\n- Bố trí vốn: Công ty tự bố trí 20 tỷ cho chi phí khác, 100 tỷ đầu tư TSCĐ xin vay Ngân hàng, trong đó 70 tỷ để xây dựng nhà xưởng, còn 30 tỷ để mua thiết bị.\n- Dự án cần thời gian chuẩn bị 6 tháng, sau đó vừa hoàn thành xây dựng nhà xưởng, vừa lắp đặt thiết bị 8 tháng tiếp theo. Tính từ khi khởi động dự án, hết 14 tháng thì chính thức sản xuất. Dự tính dự án tạo ra lợi nhuận sau thuế bình quân mỗi năm 4,2 tỷ, thu về khấu hao đều nhóm nhà xưởng trong 25 năm, nhớm thiết bị 10 năm.\n- Công ty đề nghị giải ngân toàn bộ tiền vay một lần để chủ động xây dựng nhà xưởng và mua sắm thiết bị.\n2. Thẩm định của NHTM cho thấy:\n- Dự án đủ tính pháp lý, tính hiệu quả.\n- Năng lực tài chính của Công ty tốt. Tài sản đảm bảo là của Tổng Công ty, đủ giá trị đảm bảo và tính pháp lý.\n- Công ty tự bỏ vốn 20 tỷ để khởi động dự án, sau 6 tháng Ngân hàng sẽ giải ngân toàn bộ tiền vay 100 tỷ vào tài khoản tiền gửi tại Ngân hàng để Công ty sử dụng. Thời gian ân hạn 8 tháng, hết ân hạn sẽ thu nợ gốc kỳ 1. Nợ gốc thu 3 tháng 1 lần vào ngày 25. Công ty phải dành 100% nguồn thu của dự án để trả nợ gốc. Tiền lãi thu hàng tháng vào ngày 25 theo dư nợ còn lại.\n- Lãi suất cho vay: 10%/năm, cố định 12 tháng kể từ ngày giải ngân, sau đó sẽ thỏa thuận lại.\nYêu cầu: Nếu Công ty chấp thuận thẩm định của NHTM A như trên, bộ phận tín dụng hãy tính toán Số tiền có thể cho vay dự án là bao nhiêu và Thời hạn cho vay (kể cả ân hạn) là bao lâu?",
    "options": [
      {
        "id": "A",
        "text": "100 tỷ đ và 128 tháng"
      },
      {
        "id": "B",
        "text": "100 tỷ đ và 120 tháng"
      },
      {
        "id": "C",
        "text": "100 tỷ đ và 112 tháng"
      },
      {
        "id": "D",
        "text": "100 tỷ đ và 126 tháng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_36",
    "type": "multiple_choice",
    "content": "Câu 36: Một NHTM nhận được dự án vay vốn của một Công ty độc lập thuộc Tổng Công ty để vay dài hạn phát triển kinh doanh như sau:\n1. Tóm tắt dự án:\n- Tên dự án: Dự án xây dựng nhà xưởng và lắp đặt thiết bị sản xuất vật liệu xây dựng\n- Mục tiêu dự án: Sản xuất vật liệu xây dựng cung cấp cho các khu công nghiệp\n- Tổng vốn đầu tư: 120 tỷ đồng, trong đó 100 tỷ để xây dựng nhà xưởng và mua sắm thiết bị (TSCĐ), 20 tỷ là các chi phí khác.\n- Bố trí vốn: Công ty tự bố trí 20 tỷ cho chi phí khác, 100 tỷ đầu tư TSCĐ xin vay Ngân hàng, trong đó 70 tỷ để xây dựng nhà xưởng, còn 30 tỷ để mua thiết bị.\n- Dự án cần thời gian chuẩn bị 6 tháng, sau đó vừa hoàn thành xây dựng nhà xưởng, vừa lắp đặt thiết bị 8 tháng tiếp theo. Tính từ khi khởi động dự án, hết 14 tháng thì chính thức sản xuất. Dự tính dự án tạo ra lợi nhuận sau thuế bình quân mỗi năm 4,2 tỷ, thu về khấu hao đều nhóm nhà xưởng trong 25 năm, nhớm thiết bị 10 năm.\n- Công ty đề nghị giải ngân toàn bộ tiền vay một lần để chủ động xây dựng nhà xưởng và mua sắm thiết bị.\n2. Thẩm định của NHTM cho thấy:\n- Dự án đủ tính pháp lý, tính hiệu quả.\n- Năng lực tài chính của Công ty tốt. Tài sản đảm bảo là của Tổng Công ty, đủ giá trị đảm bảo và tính pháp lý.\n- Công ty tự bỏ vốn 20 tỷ để khởi động dự án, sau 6 tháng Ngân hàng sẽ giải ngân toàn bộ tiền vay 100 tỷ vào tài khoản tiền gửi tại Ngân hàng để Công ty sử dụng. Thời gian ân hạn 8 tháng, hết ân hạn sẽ thu nợ gốc kỳ 1. Nợ gốc thu 3 tháng 1 lần vào ngày 25. Công ty phải dành 100% nguồn thu của dự án để trả nợ gốc. Tiền lãi thu hàng tháng vào ngày 25 theo dư nợ còn lại.\n- Lãi suất cho vay: 10%/năm, cố định 12 tháng kể từ ngày giải ngân, sau đó sẽ thỏa thuận lại.\nYêu cầu: Nếu Công ty chấp thuận thẩm định của NHTM A như trên, bộ phận tín dụng hãy tính toán: (Biết thời gian cho vay kể cả thời gian ân hạn là 10 năm 8 tháng)",
    "options": [
      {
        "id": "A",
        "text": "42 kỳ và 2,4 tỷ đ/kỳ"
      },
      {
        "id": "B",
        "text": "40 kỳ và 2,5 tỷ đ/kỳ"
      },
      {
        "id": "C",
        "text": "40 kỳ và 3,0 tỷ đ/kỳ"
      },
      {
        "id": "D",
        "text": "42 kỳ và 2,86 tỷ đ/kỳ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_37",
    "type": "multiple_choice",
    "content": "Câu 37: Một NHTM nhận được dự án vay vốn của một Công ty độc lập thuộc Tổng Công ty để vay dài hạn phát triển kinh doanh như sau:\n1. Tóm tắt dự án:\n- Tên dự án: Dự án xây dựng nhà xưởng và lắp đặt thiết bị sản xuất vật liệu xây dựng\n- Mục tiêu dự án: Sản xuất vật liệu xây dựng cung cấp cho các khu công nghiệp\n- Tổng vốn đầu tư: 120 tỷ đồng, trong đó 100 tỷ để xây dựng nhà xưởng và mua sắm thiết bị (TSCĐ), 20 tỷ là các chi phí khác.\n- Bố trí vốn: Công ty tự bố trí 20 tỷ cho chi phí khác, 100 tỷ đầu tư TSCĐ xin vay Ngân hàng, trong đó 70 tỷ để xây dựng nhà xưởng, còn 30 tỷ để mua thiết bị.\n- Dự án cần thời gian chuẩn bị 6 tháng, sau đó vừa hoàn thành xây dựng nhà xưởng, vừa lắp đặt thiết bị 8 tháng tiếp theo. Tính từ khi khởi động dự án, hết 14 tháng thì chính thức sản xuất. Dự tính dự án tạo ra lợi nhuận sau thuế bình quân mỗi năm 4,2 tỷ, thu về khấu hao đều nhóm nhà xưởng trong 25 năm, nhớm thiết bị 10 năm.\n- Công ty đề nghị giải ngân toàn bộ tiền vay một lần để chủ động xây dựng nhà xưởng và mua sắm thiết bị.\n2. Thẩm định của NHTM cho thấy:\n- Dự án đủ tính pháp lý, tính hiệu quả.\n- Năng lực tài chính của Công ty tốt. Tài sản đảm bảo là của Tổng Công ty, đủ giá trị đảm bảo và tính pháp lý.\n- Công ty tự bỏ vốn 20 tỷ để khởi động dự án, sau 6 tháng Ngân hàng sẽ giải ngân toàn bộ tiền vay 100 tỷ vào tài khoản tiền gửi tại Ngân hàng để Công ty sử dụng. Thời gian ân hạn 8 tháng, hết ân hạn sẽ thu nợ gốc kỳ 1. Nợ gốc thu 3 tháng 1 lần vào ngày 25. Công ty phải dành 100% nguồn thu của dự án để trả nợ gốc. Tiền lãi thu hàng tháng vào ngày 25 theo dư nợ còn lại.\n- Lãi suất cho vay: 10%/năm, cố định 12 tháng kể từ ngày giải ngân, sau đó sẽ thỏa thuận lại.\nYêu cầu: Bộ phận tín dụng hãy tính xem: Nếu giải ngân toàn bộ tiền vay vào ngày 25/6/năm N thì lãi phải thu vào ngày hết hạn ân hạn (25/02/năm N+1) là bao nhiêu? (Năm tính 365 ngày, tháng tính lãi ngày là 31 ngày)",
    "options": [
      {
        "id": "A",
        "text": "849 trđ"
      },
      {
        "id": "B",
        "text": "822 trđ"
      },
      {
        "id": "C",
        "text": "845 trđ"
      },
      {
        "id": "D",
        "text": "830 trđ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_38",
    "type": "multiple_choice",
    "content": "Câu 38: Chi nhánh NHTM- K nhận được bộ hồ sơ đề nghị vay vốn DAĐT mở rộng sản xuất mặt hàng đồ điện dân dụng của Công ty Hà Minh.\n1. Tóm tắt nội dung dự án:\n- Tên dự án: Đầu tư mở rộng sản xuất đồ điện dân dụng;\n- Tổng vốn đầu tư dự án: 40 tỷ đồng, dùng toàn bộ mua thiết bị công nghệ;\n- Nguồn vốn đầu tư: Vay NHTM toàn bộ 40 tỷ đồng với thời hạn 8 năm, chưa tính thời gian ân hạn.\n2. Thẩm định của NHTM- K cho thấy:\n- Hồ sơ pháp lý của Công ty và của Dự án đầy đủ, hợp pháp và hợp lý;\n- Dự án đã được HĐQT Công ty phê duyệt về tính khả thi, tính hiệu quả, chấp thuận đề xuất vay NHTM số tiền 40 tỷ đồng với thời hạn xin vay phụ thuộc vào nguồn thu nợ và 3 tháng ân hạn để mua máy móc thiết bị, lắp đặt, chạy thử. Máy móc sử dụng 20 năm, khấu hao đều. Lợi nhuận trước thuế hàng năm của dự án là 4 tỷ đồng, chịu thuế thu nhập doanh nghiệp là 25%;\n- Ngân hàng tính lại các chỉ tiêu, nhận thấy có thể cho vay 80% nhu cầu vốn của Dự án, Công ty phải tự bỏ vốn 20% để cùng chịu trách nhiệm. Lãi suất cho vay là 12%/năm, trả nợ gốc 3 tháng/lần vào cùng ngày tính và thu lãi. Công ty đủ tin cậy để đảm bảo tiền vay từ tài sản hình thành từ vốn vay.\nYêu cầu: Bộ phận Tín dụng tính toán cụ thể: Số tiền có thể cho vay và Thời hạn cho vay bao lâu? (gồm thời hạn thu nợ gốc và thời gian ân hạn), nếu doanh nghiệp chấp thuận dùng toàn bộ lợi nhuận sau thuế và tiền khấu hao máy móc, thiết bị của dự án để trả nợ",
    "options": [
      {
        "id": "A",
        "text": "32 tỷ đ và 77 tháng"
      },
      {
        "id": "B",
        "text": "32 tỷ đ và 80 tháng"
      },
      {
        "id": "C",
        "text": "40 tỷ đ và 80 tháng"
      },
      {
        "id": "D",
        "text": "40 tỷ đ và 83 tháng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_39",
    "type": "multiple_choice",
    "content": "Câu 39: Chi nhánh NHTM- K nhận được bộ hồ sơ đề nghị vay vốn DAĐT mở rộng sản xuất mặt hàng đồ điện dân dụng của Công ty Hà Minh.\n1. Tóm tắt nội dung dự án:\n- Tên dự án: Đầu tư mở rộng sản xuất đồ điện dân dụng;\n- Tổng vốn đầu tư dự án: 40 tỷ đồng, dùng toàn bộ mua thiết bị công nghệ;\n- Nguồn vốn đầu tư: Vay NHTM toàn bộ 40 tỷ đồng với thời hạn 8 năm, chưa tính thời gian ân hạn.\n2. Thẩm định của NHTM cho thấy:\n- Hồ sơ pháp lý của Công ty và của Dự án đầy đủ, hợp pháp và hợp lý;\n- Dự án đã được HĐQT Công ty phê duyệt về tính khả thi, tính hiệu quả, chấp thuận đề xuất vay NHTM số tiền 40 tỷ đồng với thời hạn xin vay phụ thuộc vào nguồn thu nợ và 3 tháng ân hạn để mua máy móc thiết bị, lắp đặt, chạy thử. Máy móc sử dụng 20 năm, khấu hao đều. Lợi nhuận trước thuế hàng năm của dự án là 4 tỷ đồng, chịu thuế thu nhập doanh nghiệp là 25%;\n- Ngân hàng tính lại các chỉ tiêu, nhận thấy có thể cho vay 80% nhu cầu vốn của Dự án, Công ty phải tự bỏ vốn 20% để cùng chịu trách nhiệm. Lãi suất cho vay là 12%/năm, trả nợ gốc 3 tháng/lần vào cùng ngày tính và thu lãi. Công ty đủ tin cậy để đảm bảo tiền vay từ tài sản hình thành từ vốn vay.\nYêu cầu: Bộ phận Tín dụng tính toán cụ thể: Số kỳ phải trả nợ theo gốc và số tiền gốc phải thu mỗi kỳ? (Biết tổng thời hạn cho vay gồm cả thời gian ân hạn là 80 tháng)",
    "options": [
      {
        "id": "A",
        "text": "27 kỳ và 1.185 trđ/kỳ"
      },
      {
        "id": "B",
        "text": "27 kỳ và 1.481,5 trđ/kỳ"
      },
      {
        "id": "C",
        "text": "25 kỳ và 1.280 trđ/kỳ"
      },
      {
        "id": "D",
        "text": "25 kỳ và 1.600 trđ/kỳ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_40",
    "type": "multiple_choice",
    "content": "Câu 40: Công ty Sao Mai muốn xin hạn mức tín dụng VLĐ tại NHTM- X là 18 tỷ đồng. Công ty gửi báo cáo tài chính gần nhất như sau (số dư bình quân cả năm, đơn vị tính: tỷ đồng)\n[Báo cáo tài chính — ĐV: tỷ đồng]\n• TÀI SẢN (Tổng Tài sản: 122,5):\n  1. TSLĐ: 32,5\n    - Vốn bằng tiền: 0,5\n    - Các khoản phải thu: 2\n    - Hàng dự trữ: 30\n  2. TSCĐ: 90\n    - Nguyên giá: 250\n    - Hao mòn luỹ kế: (160)\n• NGUỒN VỐN (Tổng Nguồn vốn: 122,5):\n  1. Nợ phải trả: 22,5\n    - Các khoản phải trả: 10\n    - Vay ngắn hạn ngân hàng X: 12,5\n  2. Vốn chủ sở hữu: 100\nDoanh thu thuần: 190 tỷ đồng\nThu nhập ròng sau thuế: 12,3 tỷ đồng\nHiện tại Công ty đang vay vốn ngắn hạn NHTM theo hình thức cho vay từng lần. Hình thức vay này gây nhiều khó khăn cho công ty, hơn nữa nhu cầu vay vốn phát sinh thường xuyên nên Công ty đề nghị NHTM chuyển sang hình thức cho vay theo hạn mức tín dụng. Công ty cũng đưa ra phương án mở rộng dự trữ để tăng thêm doanh thu 10% trong năm sau.\nNăm nay:\n- Vốn chủ sở hữu 100 tỷ đ dùng để tài trợ TSCĐ (90 tỷ đ) và TSLĐ (10 tỷ đ)\n- Nguồn để tài trợ cho TSLĐ (32,5 tỷ đ) gồm có VCSH (10 tỷ đ), Tín dụng TM (10 tỷ đ) và vay NH X (12,5 tỷ đ)\nNăm sau: Công ty cần vay NH để tài trợ cho các chi phí VLĐ nhưng không cần tài trợ cho toàn bộ chi phí mà chỉ cần đủ cho 1 vòng quay vốn.\nYêu cầu: Hãy tính số vòng quay VLĐ của Công ty và hạn mức tín dụng có thể đối với Công ty Sao Mai với các thông tin trên (Biết rằng số vòng quay VLĐ năm sau của Công ty không thay đổi)",
    "options": [
      {
        "id": "A",
        "text": "5,8 vòng/6 vòng và 14,8 tỷ đ"
      },
      {
        "id": "B",
        "text": "5,8 vòng/6 vòng và 24,8 tỷ đ"
      },
      {
        "id": "C",
        "text": "6,4 vòng và 14,8 tỷ đ"
      },
      {
        "id": "D",
        "text": "6,4 vòng và 24,8 tỷ đ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_41",
    "type": "multiple_choice",
    "content": "Câu 41: Trước tháng 5/20N Công ty cao su Đồng Nai gửi đến NHTM hồ sơ vay vốn đầu tư TSCĐ cho dự án mở rộng sản xuất kinh doanh. Sau khi xem xét và thẩm định dự án đầu tư, NHTM A đã thống nhất với Công ty về các số liệu sau:\n- Chi phí xây lắp: 2.500 triệu.\n- Chi phí XDCB khác: 800 triệu\n- Chi phí mua thiết bị và vận chuyển lắp đặt thiết bị: 3.210 triệu\n- Vốn tự có của công ty tham gia thực hiện dự án bằng 30% tổng giá trị dự án\n- Các nguồn vốn khác tham gia dự án: 280 triệu\n- Lợi nhuận công ty thu được hàng năm sau khi đầu tư là 2.250 triệu (tăng 25% so với trước khi đầu tư)\n- Tỷ lệ khấu hao TSCĐ hàng năm: 20%\n- Giá trị tài sản thế chấp: 6.170 triệu\n- Toàn bộ lợi nhuận tăng thêm sau khi thực hiện dự án đều được dùng trả nợ NH\n- Nguồn vốn khác dùng để trả nợ NH là: 85,1 triệu/năm\n- Khả năng nguồn vốn của NH đáp ứng đủ nhu cầu vay của công ty\n- Dư nợ tài khoản cho vay vốn cố định của công ty cuối ngày 4/6/20N là 850 triệu\n- Ngân hàng cho vay tối đa bằng 70% giá trị tài sản thế chấp\n- Dự án khởi công 1/5/20N và dự định hoàn thành đưa vào sử dụng 1/11/20N\nYêu cầu: Hãy xác định nhu cầu vay vốn NHTM của Công ty và thời hạn cho vay của NHTM đối với dự án trên?",
    "options": [
      {
        "id": "A",
        "text": "4.379 trđ và 37 tháng"
      },
      {
        "id": "B",
        "text": "4.277 trđ và 43 tháng"
      },
      {
        "id": "C",
        "text": "4.379 trđ và 43 tháng"
      },
      {
        "id": "D",
        "text": "4.277 trđ và 37 tháng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_42",
    "type": "multiple_choice",
    "content": "Câu 42: Công ty Thanh Xuân lập phương án kinh doanh và kế hoạch tài chính năm N+1, đề xuất vay NHTM A cho nhu cầu VLĐ với hình thức vay theo hạn mức tín dụng.\n1. Về phương án kinh doanh (tóm tắt) năm N+1:\n- Nhu cầu VLĐ tăng lên do Công ty mở rộng quy mô kinh doanh tới thị trường mới và các mặt hàng mới.\n- Sản phẩm kinh doanh đã được xác định cụ thể, phương án kinh doanh đã được Hội đồng quản trị Công ty phê duyệt.\n2. Về kế hoạch tài chính năm N+1:\nĐV: triệu VND\n[Bảng cân đối kế toán kế hoạch năm N+1 — ĐV: triệu VND]\n• TÀI SẢN (Tổng cộng: 54.000):\n  A. Tài sản ngắn hạn (VLĐ): 18.000\n    1. Vốn bằng tiền: 3.000\n    2. Hàng tồn kho: 2.400\n    3. Nợ phải thu: 5.600\n    4. Chứng khoán ngắn hạn: 0\n    5. TS ngắn hạn khác: 7.000\n  B. Tài sản dài hạn: 36.000\n    1. Nguyên giá: 21.000\n    2. Khấu hao lũy kế: (1.000)\n    3. Xây dựng cơ bản dở dang: 16.000\n• NGUỒN VỐN (Tổng cộng: 54.000):\n  A. Nợ phải trả: 10.000\n    1. Nợ ngắn hạn khách hàng: 10.000\n      - Phải trả người bán: 2.000\n      - Nhận trước của người mua: 1.900\n      - Nợ công nhân viên: 1.700\n      - Phải nộp NSNN: 400\n      - Vay ngắn hạn NH: 4.000\n    2. Vay dài hạn NH: -\n  B. Vốn chủ sở hữu: 44.000\n    1. Vốn điều lệ: 34.000\n    2. Các quỹ để lại: 6.000\nThuyết minh kế hoạch tài chính năm N+1:\n- Do khó khăn về thị trường nên nợ phải thu và hàng tồn kho chưa thể giảm thấp ngay, nhưng Công ty đã có kế hoạch giảm thấp phần lớn sau khi được vay Ngân hàng để giải quyết khó khăn trước mắt.\n- Nguồn nợ vay ngắn hạn Ngân hàng 4.000 triệu nêu trên là hạn mức tín dụng dự kiến xin vay toàn bộ trong kế hoạch tài chính. Dự kiến VLĐ quay được 1 vòng.\n3. Thẩm định của NHTM A: Phương án kinh doanh của Công ty là khả thi, kế hoạch tài chính phù hợp; Công ty là khách hàng xếp hạng doanh nghiệp hạng A, được vay VLĐ tín chấp theo hạn mức tín dụng, duy trì trong 6 tháng.\nYêu cầu: Xác định năm N+1 Công ty có nguồn tự lo cho VLĐ là bao nhiêu và hạn mức tín dụng là bao nhiêu?",
    "options": [
      {
        "id": "A",
        "text": "14.000 và 4.000"
      },
      {
        "id": "B",
        "text": "8.000 và 10.000"
      },
      {
        "id": "C",
        "text": "6.000 và 12.000"
      },
      {
        "id": "D",
        "text": "12.000 và 6.000"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_43",
    "type": "multiple_choice",
    "content": "Câu 43: Công ty Thanh Xuân lập phương án kinh doanh và kế hoạch tài chính năm N+1, đề xuất vay NHTM A cho nhu cầu VLĐ với hình thức vay theo hạn mức tín dụng.\n1. Về phương án kinh doanh (tóm tắt) năm N+1:\n- Nhu cầu VLĐ tăng lên do Công ty mở rộng quy mô kinh doanh tới thị trường mới và các mặt hàng mới.\n- Sản phẩm kinh doanh đã được xác định cụ thể, phương án kinh doanh đã được Hội đồng quản trị Công ty phê duyệt.\n2. Về kế hoạch tài chính năm N+1:\nĐV: triệu VND\n[Bảng cân đối kế toán kế hoạch năm N+1 — ĐV: triệu VND]\n• TÀI SẢN (Tổng cộng: 54.000):\n  A. Tài sản ngắn hạn (VLĐ): 18.000\n    1. Vốn bằng tiền: 3.000\n    2. Hàng tồn kho: 2.400\n    3. Nợ phải thu: 5.600\n    4. Chứng khoán ngắn hạn: 0\n    5. TS ngắn hạn khác: 7.000\n  B. Tài sản dài hạn: 36.000\n    1. Nguyên giá: 21.000\n    2. Khấu hao lũy kế: (1.000)\n    3. Xây dựng cơ bản dở dang: 16.000\n• NGUỒN VỐN (Tổng cộng: 54.000):\n  A. Nợ phải trả: 10.000\n    1. Nợ ngắn hạn khách hàng: 10.000\n      - Phải trả người bán: 2.000\n      - Nhận trước của người mua: 1.900\n      - Nợ công nhân viên: 1.700\n      - Phải nộp NSNN: 400\n      - Vay ngắn hạn NH: 4.000\n    2. Vay dài hạn NH: -\n  B. Vốn chủ sở hữu: 44.000\n    1. Vốn điều lệ: 34.000\n    2. Các quỹ để lại: 6.000\nThuyết minh kế hoạch tài chính năm N+1:\n- Do khó khăn về thị trường nên nợ phải thu và hàng tồn kho chưa thể giảm thấp ngay, nhưng Công ty đã có kế hoạch giảm thấp phần lớn sau khi được vay Ngân hàng để giải quyết khó khăn trước mắt.\n- Nguồn nợ vay ngắn hạn Ngân hàng 4.000 triệu nêu trên là hạn mức tín dụng dự kiến xin vay toàn bộ trong kế hoạch tài chính. Dự kiến VLĐ quay được 1 vòng.\n3. Thẩm định của NHTM A: Phương án kinh doanh của Công ty là khả thi, kế hoạch tài chính phù hợp; Công ty là khách hàng xếp hạng doanh nghiệp hạng A, được vay VLĐ tín chấp theo hạn mức tín dụng, duy trì trong 6 tháng.\nYêu cầu: Nếu Ngân hàng yêu cầu Công ty phải tự sắp xếp lấy 20% phần VLĐ chưa có nguồn bố trí bằng các biện pháp tích cực hơn thì hạn mức tín dụng được xác định là bao nhiêu?",
    "options": [
      {
        "id": "A",
        "text": "4.000 trđ"
      },
      {
        "id": "B",
        "text": "3.200 trđ"
      },
      {
        "id": "C",
        "text": "3.600 trđ"
      },
      {
        "id": "D",
        "text": "4.800 trđ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_44",
    "type": "multiple_choice",
    "content": "Câu 44: NHTM A nhận được hồ sơ vay vốn của Công ty Hải Ninh cho một DAĐT\n1. Tóm tắt thông tin dự án:\n- Tên dự án: DAĐT xây dựng phân xưởng chế biến nông sản.\n- Tổng vốn đầu tư: 50 tỷ đồng, trong đó:\n+ Thuê quyền sử dụng đất: 3 tỷ đồng.\n+ Giá trị nhà xưởng mua lại: 7 tỷ đồng.\n+ Tổng chi phí mua sắm máy móc thiết bị: 40 tỷ đồng.\n- Nguồn vốn đầu tư:\n+ Công ty tự bố trí nguồn vốn để thuê đất, mua lại nhà xưởng và nhu cầu VLĐ\n+ Phần vốn mua sắm máy móc thiết bị (TSCĐ) Công ty xin vay toàn bộ 40 tỷ đồng. Thời hạn trả nợ gốc 10 năm bằng các nguồn thu do DA tạo ra.\n- DA đi vào sản xuất sau 3 tháng mua sắm, lắp đặt, chạy thử và 1 tháng sản xuất thử, sau 4 tháng là trả nợ gốc ngay kỳ 1.\n- Máy móc khấu hao đều trong 10 năm. DA tạo ra lợi nhuận sau thuế bình quân hàng năm 1.000 triệu đồng. Công ty đề nghị NH giải ngân toàn bộ 1 lần tiền vay vào ngày 25/04/ năm N+1.\n- Tài sản bảo đảm tiền vay là toàn bộ giá trị nhà xưởng, quyền sử dụng đất, đánh giá tại thời điểm vay vốn là 200 tỷ đồng, chưa thế chấp tại NH nào.\nII. Thẩm định của Ngân hàng\n- Hồ sơ pháp lý, hồ sơ vay vốn đầy đủ, hợp pháp, hợp lệ. Các chỉ tiêu tài chính đánh giá là có hiệu quả, khả thi.\n- Công ty xếp hạng tín dụng hạng B nên phải có tài sản bảo đảm cho nợ vay, nếu là đất đai, nhà xưởng thì tỷ lệ cho vay không quá 30% giá trị tính tại thời điểm cho vay.\n- Vốn mua sắm máy móc thiết bị có thể cho vay 100% nhu cầu nhưng yêu cầu Công ty phải sử dụng 100% nguồn thu của DA là lợi nhuận sau thuế và 100% nguồn khấu hao của phần máy móc thiết bị để trả nợ.\n- Thời gian ân hạn chấp nhận 4 tháng kể từ ngày giải ngân ngày 25/4/năm N+1 và thời gian thu nợ gốc 2 tháng một lần. Ngày thu nợ gốc cùng với ngày thu lãi là ngày 25.\nYêu cầu: Nếu Công ty chấp thuận sự thẩm định của NHTM A trên đây, hãy tính: Số tiền cho vay và Thời gian cho vay đối với DA này?",
    "options": [
      {
        "id": "A",
        "text": "40 tỷ đ và 96 tháng"
      },
      {
        "id": "B",
        "text": "40 tỷ đ và 100 tháng"
      },
      {
        "id": "C",
        "text": "60 tỷ đ và 92 tháng"
      },
      {
        "id": "D",
        "text": "60 tỷ đ và 100 tháng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_45",
    "type": "multiple_choice",
    "content": "Câu 45: NHTM A nhận được hồ sơ vay vốn của Công ty Hải Ninh cho một DAĐT\n1. Tóm tắt thông tin dự án:\n- Tên dự án: DAĐT xây dựng phân xưởng chế biến nông sản.\n- Tổng vốn đầu tư: 50 tỷ đồng, trong đó:\n+ Thuê quyền sử dụng đất: 3 tỷ đồng.\n+ Giá trị nhà xưởng mua lại: 7 tỷ đồng.\n+ Tổng chi phí mua sắm máy móc thiết bị: 40 tỷ đồng.\n- Nguồn vốn đầu tư:\n+ Công ty tự bố trí nguồn vốn để thuê đất, mua lại nhà xưởng và nhu cầu VLĐ\n+ Phần vốn mua sắm máy móc thiết bị (TSCĐ) Công ty xin vay toàn bộ 40 tỷ đồng. Thời hạn trả nợ gốc 10 năm bằng các nguồn thu do DA tạo ra.\n- DA đi vào sản xuất sau 3 tháng mua sắm, lắp đặt, chạy thử và 1 tháng sản xuất thử, sau 4 tháng là trả nợ gốc ngay kỳ 1.\n- Máy móc khấu hao đều trong 10 năm. DA tạo ra lợi nhuận sau thuế bình quân hàng năm 1.000 triệu đồng. Công ty đề nghị NH giải ngân toàn bộ 1 lần tiền vay vào ngày 25/04/ năm N+1.\n- Tài sản bảo đảm tiền vay là toàn bộ giá trị nhà xưởng, quyền sử dụng đất, đánh giá tại thời điểm vay vốn là 200 tỷ đồng, chưa thế chấp tại NH nào.\nII. Thẩm định của Ngân hàng\n- Hồ sơ pháp lý, hồ sơ vay vốn đầy đủ, hợp pháp, hợp lệ. Các chỉ tiêu tài chính đánh giá là có hiệu quả, khả thi.\n- Công ty xếp hạng tín dụng hạng B nên phải có tài sản bảo đảm cho nợ vay, nếu là đất đai, nhà xưởng thì tỷ lệ cho vay không quá 30% giá trị tính tại thời điểm cho vay.\n- Vốn mua sắm máy móc thiết bị có thể cho vay 100% nhu cầu nhưng yêu cầu Công ty phải sử dụng 100% nguồn thu của DA là lợi nhuận sau thuế và 100% nguồn khấu hao của phần máy móc thiết bị để trả nợ.\n- Thời gian ân hạn chấp nhận 4 tháng kể từ ngày giải ngân ngày 25/4/năm N+1 và thời gian thu nợ gốc 2 tháng một lần. Ngày thu nợ gốc cùng với ngày thu lãi là ngày 25.\nYêu cầu: Nếu Công ty chấp thuận sự thẩm định của NHTM A trên đây, hãy tính: Số kỳ thu nợ gốc và Số tiền thu gốc mỗi kỳ?",
    "options": [
      {
        "id": "A",
        "text": "48 kỳ và 833,33 trđ"
      },
      {
        "id": "B",
        "text": "50 kỳ và 800,00 trđ"
      },
      {
        "id": "C",
        "text": "44 kỳ và 1.363,6 trđ"
      },
      {
        "id": "D",
        "text": "48 kỳ và 1.250 trđ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_46",
    "type": "multiple_choice",
    "content": "Câu 46: Chi nhánh NHTM B nhận được hồ sơ vay vốn DAĐT mở rộng quy mô sản xuất của Công ty điện lạnh Hòa An như sau:\n1. Tóm tắt thông tin dự án:\n- Tổng vốn đầu tư dự án: 30 tỷ đồng, trong đó 5 tỷ đồng là VLĐ, 25 tỷ đồng đầu tư vào TSCĐ. Công ty xin vay toàn bộ 25 tỷ đ mua TSCĐ, 5 tỷ đ VLĐ Công ty tự sắp xếp.\n- TSCĐ cần 03 tháng mua sắm, lắp đặt, chạy thử. Khi đi vào sản xuất, máy móc khấu hao đều trong 20 năm. Lợi nhuận sau thuế hàng năm bình quân 1.750 triệu đồng.\n2. Thẩm định của NHTM B:\n- DAĐT khả thi, hồ sơ hợp pháp, hợp lệ.\n- Tài sản đảm bảo tiền vay là nhà xưởng hiện có, đã thẩm định tại chỗ, giá trị còn lại là 120 tỷ đồng, chưa thế chấp vay vốn tại ngân hàng nào.\n- Quy định của NH chỉ cho vay tối đa 70% nhu cầu tổng vốn đầu tư DA và thu nợ theo tỷ lệ cho vay đối với nguồn thu của dự án, số còn lại Công ty phải tự bố trí vốn đối ứng.\n- Lãi suất cho vay 9%/năm, thu nợ gốc 3 tháng 1 lần vào ngày 25 hàng tháng ngay sau khi hết thời gian ân hạn. Ngày giải ngân toàn bộ vốn vay là 25/03/năm N. Tiền lãi thu hàng tháng vào ngày 25 (tính tròn 1 tháng).\nYêu cầu: Hãy xác định số tiền NHTM B có thể cho vay và số tiền thu nợ hàng năm là bao nhiêu?",
    "options": [
      {
        "id": "A",
        "text": "25 tỷ đ và 2,1 tỷ đ/năm"
      },
      {
        "id": "B",
        "text": "21 tỷ đ và 2,1 tỷ đ/năm"
      },
      {
        "id": "C",
        "text": "25 tỷ đ và 3,0 tỷ đ/năm"
      },
      {
        "id": "D",
        "text": "21 tỷ đ và 3,0 tỷ đ/năm"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_47",
    "type": "multiple_choice",
    "content": "Câu 47: Chi nhánh NHTM B nhận được hồ sơ vay vốn DAĐT mở rộng quy mô sản xuất của Công ty điện lạnh Hòa An như sau:\n1. Tóm tắt thông tin dự án:\n- Tổng vốn đầu tư dự án: 30 tỷ đồng, trong đó 5 tỷ đồng là VLĐ, 25 tỷ đồng đầu tư vào TSCĐ. Công ty xin vay toàn bộ 25 tỷ đ mua TSCĐ, 5 tỷ đ VLĐ Công ty tự sắp xếp.\n- TSCĐ cần 03 tháng mua sắm, lắp đặt, chạy thử. Khi đi vào sản xuất, máy móc khấu hao đều trong 20 năm. Lợi nhuận sau thuế hàng năm bình quân 1.750 triệu đồng.\n2. Thẩm định của NHTM B:\n- DAĐT khả thi, hồ sơ hợp pháp, hợp lệ.\n- Tài sản đảm bảo tiền vay là nhà xưởng hiện có, đã thẩm định tại chỗ, giá trị còn lại là 120 tỷ đồng, chưa thế chấp vay vốn tại ngân hàng nào.\n- Quy định của NH chỉ cho vay tối đa 70% nhu cầu tổng vốn đầu tư DA và thu nợ theo tỷ lệ cho vay đối với nguồn thu của dự án, số còn lại Công ty phải tự bố trí vốn đối ứng.\n- Lãi suất cho vay 9%/năm, thu nợ gốc 3 tháng 1 lần vào ngày 25 hàng tháng ngay sau khi hết thời gian ân hạn. Ngày giải ngân toàn bộ vốn vay là 25/03/năm N. Tiền lãi thu hàng tháng vào ngày 25 (tính tròn 1 tháng).\nYêu cầu: Hãy xác định thời hạn cho vay tối đa và số tiền thu nợ gốc mỗi kỳ là bao nhiêu?",
    "options": [
      {
        "id": "A",
        "text": "120 tháng và 641 trđ/kỳ"
      },
      {
        "id": "B",
        "text": "120 tháng và 538,46 trđ/kỳ"
      },
      {
        "id": "C",
        "text": "123 tháng và 625 trđ/năm"
      },
      {
        "id": "D",
        "text": "123 tháng và 525 trđ/kỳ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_48",
    "type": "multiple_choice",
    "content": "Câu 48: Tháng 4/năm N, Chi nhánh NHTM B nhận được hồ sơ vay vốn của Công ty Hoa Lan như sau:\nI. Tóm tắt thông tin dự án:\n- Tên dự án: Đầu tư mở rộng dây chuyền công nghệ chế biến hàng nông sản xuất khẩu và tiêu dùng trong nước.\n- Nhu cầu vốn cho DA: Tổng vốn đầu tư: 40 tỷ đồng, trong đó:\n+ Bổ sung thêm VLĐ: 10 tỷ đồng (ngoài vốn lưu động đã có 220 tỷ đồng).\n+ Đầu tư vào TSCĐ: 30 tỷ đồng.\n- Phương án bố trí nguồn vốn:\n+ VLĐ bổ sung 10 tỷ đồng do Công ty tự sắp xếp.\n+ Vốn đầu tư vào TSCĐ 30 tỷ đồng xin vay toàn bộ với thời hạn 10 năm chưa kể thời gian ân hạn 4 tháng để mua sắm, lắp đặt máy móc chạy thử. Lãi suất vay theo thỏa thuận.\n- Thời gian khai thác DA là 20 năm.\n- Phương án trả nợ từ nguồn thu của DA: Công ty dành toàn bộ tiền khấu hao cơ bản mỗi năm 1,5 tỷ đồng và lợi nhuận sau thuế hàng năm 1,75 tỷ đồng (tức chỉ sử dụng 50% lợi nhuận sau thuế) để trả nợ.\n- Tài sản bảo đảm tiền vay là giá trị của nhà xưởng hiện có, thuộc quyền sử hữu của Công ty và chưa thế chấp ở ngân hàng nào.\n- Tình hình tài chính của Công ty cuối quý I/năm N:\nBẢNG CÂN ĐỐI KẾ TOÁN (Tóm tắt)\nNgày 31/03/năm N\nĐV: tỷ VND\n[Bảng cân đối kế toán ngày 31/03/năm N — ĐV: tỷ VND]\n• TÀI SẢN (Tổng cộng: 400):\n  A. Tài sản ngắn hạn (VLĐ): 220\n  B. Tài sản dài hạn (VCĐ): 180\n    1. Nguyên giá: 245\n    2. Khấu hao lũy kế: (65)\n• NGUỒN VỐN (Tổng cộng: 400):\n  A. Nợ phải trả: 150\n    1. Nợ ngắn hạn khách hàng: 150\n    2. Vay dài hạn NH: 0\n  B. Vốn chủ sở hữu: 250\n    1. Vốn điều lệ: 245\n    2. Quỹ đầu tư phát triển: 5\nII. Thẩm định của NHTM B:\n- DA và khách hàng đủ cơ sơ pháp lý, dự án khả thi.\n- Công ty là khách hàng thường xuyên, hiện không có nợ vay. Tình hình tài chính lành mạnh. Tài sản bảo đảm nợ đã được kiểm tra tại chỗ, hợp pháp, còn tốt, phù hợp giá trị sổ sách kế toán.\n- Nếu Ngân hàng cho vay 100% vốn đầu tư TSCĐ dự án thì phải sử dụng 100% nguồn thu của DA để trả nợ.\n- Chi nhánh chỉ được quyền quyết định cho vay không quá 5 tỷ đồng mỗi hồ sơ vay vốn, nếu quá giới hạn phải trình lên Hội sở quyết định.\nIII. Yêu cầu đề xuất sau thẩm định:\nCông ty còn nguồn vốn chủ sở hữu tại thời điểm 31/3/năm N để đầu tư TSCĐ của DA là bao nhiêu? Ngân hàng có thể cho vay bao nhiêu? (nếu Công ty vẫn phải duy trì số VLĐ 220 tỷ cho kỳ sau, trong đó nguồn nợ ngắn hạn có thể vẫn sử dụng được 150 tỷ, còn lại là 70 tỷ từ nguồn vốn chủ sở hữu cộng thêm 180 tỷ cho vốn cố định).",
    "options": [
      {
        "id": "A",
        "text": "Vốn chủ sở hữu đã dùng hết: 250 tỷ đ; NHTM B cho vay 100% nhu cầu đầu tư TSCĐ dự án: 30 tỷ < 180 tỷ giá trị TSĐB và Chi nhánh trình Hội sở phê duyệt mức cho vay"
      },
      {
        "id": "B",
        "text": "Vốn chủ sở hữu đã dùng hết: 250 tỷ đ; NHTM B cho vay 70% nhu cầu đầu tư TSCĐ dự án: 21 tỷ đ.< 180 tỷ đ giá trị TSĐB và Chi nhánh trình Hội sở phê duyệt mức cho vay"
      },
      {
        "id": "C",
        "text": "Vốn chủ sở hữu đã dùng hết: 250 tỷ đ; NHTM B cho vay 50% nhu cầu đầu tư TSCĐ dự án: 15 tỷ đ.< 180 tỷ đ giá trị TSĐB và Chi nhánh trình Hội sở phê duyệt mức cho vay"
      },
      {
        "id": "D",
        "text": "Vốn chủ sở hữu đã dùng hết: 250 tỷ đ; Nhu cầu vay của doanh nghiệp quá lớn (vượt mức phán quyết cho vay của Chi nhánh NHTM B), thời hạn 20 năm nên Ngân hàng từ chối cho vay."
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_49",
    "type": "multiple_choice",
    "content": "Câu 49: Tháng 4/năm N, Chi nhánh NHTM B nhận được hồ sơ vay vốn của Công ty Hoa Lan như sau:\nI. Tóm tắt thông tin dự án:\n- Tên dự án: Đầu tư mở rộng dây chuyền công nghệ chế biến hàng nông sản xuất khẩu và tiêu dùng trong nước.\n- Nhu cầu vốn cho DA: Tổng vốn đầu tư: 40 tỷ đồng, trong đó:\n+ Bổ sung thêm VLĐ: 10 tỷ đồng (ngoài vốn lưu động đã có 220 tỷ đồng).\n+ Đầu tư vào TSCĐ: 30 tỷ đồng.\n- Phương án bố trí nguồn vốn:\n+ VLĐ bổ sung 10 tỷ đồng do Công ty tự sắp xếp.\n+ Vốn đầu tư vào TSCĐ 30 tỷ đồng xin vay toàn bộ với thời hạn 10 năm chưa kể thời gian ân hạn 4 tháng để mua sắm, lắp đặt máy móc chạy thử. Lãi suất vay theo thỏa thuận.\n- Thời gian khai thác DA là 20 năm.\n- Phương án trả nợ từ nguồn thu của DA: Công ty dành toàn bộ tiền khấu hao cơ bản mỗi năm 1,5 tỷ đồng và lợi nhuận sau thuế hàng năm 1,75 tỷ đồng (tức chỉ sử dụng 50% lợi nhuận sau thuế) để trả nợ.\n- Tài sản bảo đảm tiền vay là giá trị của nhà xưởng hiện có, thuộc quyền sử hữu của Công ty và chưa thế chấp ở ngân hàng nào.\n- Tình hình tài chính của Công ty cuối quý I/năm N:\nBẢNG CÂN ĐỐI KẾ TOÁN (Tóm tắt)\nNgày 31/03/năm N\nĐV: tỷ VND\n[Bảng cân đối kế toán ngày 31/03/năm N — ĐV: tỷ VND]\n• TÀI SẢN (Tổng cộng: 400):\n  A. Tài sản ngắn hạn (VLĐ): 220\n  B. Tài sản dài hạn (VCĐ): 180\n    1. Nguyên giá: 245\n    2. Khấu hao lũy kế: (65)\n• NGUỒN VỐN (Tổng cộng: 400):\n  A. Nợ phải trả: 150\n    1. Nợ ngắn hạn khách hàng: 150\n    2. Vay dài hạn NH: 0\n  B. Vốn chủ sở hữu: 250\n    1. Vốn điều lệ: 245\n    2. Quỹ đầu tư phát triển: 5\nII. Thẩm định của NHTM B:\n- DA và khách hàng đủ cơ sơ pháp lý, dự án khả thi.\n- Công ty là khách hàng thường xuyên, hiện không có nợ vay. Tình hình tài chính lành mạnh. Tài sản bảo đảm nợ đã được kiểm tra tại chỗ, hợp pháp, còn tốt, phù hợp giá trị sổ sách kế toán.\n- Nếu Ngân hàng cho vay 100% vốn đầu tư TSCĐ dự án thì phải sử dụng 100% nguồn thu của DA để trả nợ.\n- Chi nhánh chỉ được quyền quyết định cho vay không quá 5 tỷ đồng mỗi hồ sơ vay vốn, nếu quá giới hạn phải trình lên Hội sở quyết định.\nIII. Yêu cầu: Thời gian ân hạn của DA là 4 tháng, sau đó cứ 2 tháng thu nợ gốc 1 lần thì thời hạn cho vay là bao lâu và số tiền thu nợ gốc mỗi kỳ là bao nhiêu?",
    "options": [
      {
        "id": "A",
        "text": "72 tháng và 833,33 trđ/kỳ"
      },
      {
        "id": "B",
        "text": "76 tháng và 833,33 trđ/kỳ"
      },
      {
        "id": "C",
        "text": "72 tháng và 789,47 trđ/kỳ"
      },
      {
        "id": "D",
        "text": "76 tháng và 882,35 trđ/kỳ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_50",
    "type": "multiple_choice",
    "content": "Câu 50: NHTM A nhận được hồ sơ vay vốn của Công ty Thái Dương để đầu tư TSCĐ cho việc tăng quy mô kinh doanh.\nI. Tóm tắt thông tin dự án:\n- Tên dự án: Đầu tư máy móc mở rộng dây chuyền sản xuất đồ gỗ dân dụng.\n- Vốn đầu tư: 40 tỷ đồng để mua máy móc. Máy móc sử dụng trong 20 năm, khấu hao đều.\n- Nguồn vốn cho DA và khả năng trả nợ: Nguồn vốn xin vay 60% (tức 24 tỷ đồng), còn lại là vốn Công ty tự bố trí.\n- Nguồn trả nợ gốc là lợi nhuận sau thuế của DA và tiền khấu hao máy móc của DA.\n- Dự kiến DA cần 3 tháng mua sắm, lắp đặt máy móc, sau đó đi vào sản xuất kinh doanh.\n- Hàng năm dự kiến doanh thu, chi phí bình quân như sau:\n+ Doanh thu thuần: 9 tỷ đồng\n+ Chi phí sản phẩm tiêu thụ: 3,25 tỷ đồng\n+ Chi phí khấu hao máy móc: 2 tỷ đồng\n+ Thuế thu nhập doanh nghiệp: 20%.\n- HĐQT Công ty đã phê duyệt DAĐT, phương án bố trí vốn và dự toán thu nhập, chi phí như trên.\n- Tài sản bảo đảm là giá trị còn lại của nhà cửa hiện có, theo đó: nguyên giá của nhà cửa là 130 tỷ đồng, đã khấu hao 90 tỷ đồng.\nII. Thẩm định của Ngân hàng\n- Chấp nhận tính pháp lý, tính khả thi của DA.\n- Có thể bố trí nguồn vốn để cho vay nhưng yêu cầu Công ty phải có vốn đối ứng.\n- Mức cho vay tối đa bằng 50% giá trị còn lại của tài sản đảm bảo tiền vay nếu là nhà cửa thuộc sở hữu của Công ty và hiện chưa có thế chấp tại NH nào.\n- Thời hạn cho vay bao gồm 3 tháng ân hạn và thời hạn thu nợ gốc. Thời hạn thu nợ gốc phụ thuộc vào nguồn trả nợ từ DA mang lại bình quân hàng năm, trả nợ theo tỷ lệ tham gia của vốn vay theo DA.\n- Lãi suất vay được thỏa thuận theo quy định hiện hành, thu lãi hàng tháng.\nIII. Yêu cầu: Xác định số tiền NHTM A có thể cho vay DA trên?",
    "options": [
      {
        "id": "A",
        "text": "65 tỷ đ"
      },
      {
        "id": "B",
        "text": "40 tỷ đ"
      },
      {
        "id": "C",
        "text": "20 tỷ đ"
      },
      {
        "id": "D",
        "text": "45 tỷ đ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_51",
    "type": "multiple_choice",
    "content": "Câu 51: NHTM B nhận được hồ sơ vay vốn của Công ty Thái Dương để đầu tư TSCĐ cho việc tăng quy mô kinh doanh.\nI. Tóm tắt thông tin dự án:\n- Tên dự án: Đầu tư máy móc mở rộng dây chuyền sản xuất đồ gỗ dân dụng.\n- Vốn đầu tư: 40 tỷ đồng để mua máy móc. Máy móc sử dụng trong 20 năm, khấu hao đều.\n- Nguồn vốn cho DA và khả năng trả nợ: Nguồn vốn xin vay 60% (tức 24 tỷ đồng), còn lại là vốn Công ty tự bố trí.\n- Nguồn trả nợ gốc là lợi nhuận sau thuế của DA và tiền khấu hao máy móc của DA.\n- Dự kiến DA cần 3 tháng mua sắm, lắp đặt máy móc, sau đó đi vào sản xuất kinh doanh.\n- Hàng năm dự kiến doanh thu, chi phí bình quân như sau:\n+ Doanh thu thuần: 9 tỷ đồng\n+ Chi phí sản phẩm tiêu thụ: 3,25 tỷ đồng\n+ Chi phí khấu hao máy móc: 2 tỷ đồng\n+ Thuế thu nhập doanh nghiệp: 20%.\n- HĐQT Công ty đã phê duyệt DAĐT, phương án bố trí vốn và dự toán thu nhập, chi phí như trên.\n- Tài sản bảo đảm là giá trị còn lại của nhà cửa hiện có, theo đó: nguyên giá của nhà cửa là 130 tỷ đồng, đã khấu hao 90 tỷ đồng.\nII. Thẩm định của Ngân hàng\n- Chấp nhận tính pháp lý, tính khả thi của DA.\n- Có thể bố trí nguồn vốn để cho vay nhưng yêu cầu Công ty phải có vốn đối ứng.\n- Mức cho vay tối đa bằng 50% giá trị còn lại của tài sản đảm bảo tiền vay nếu là nhà cửa thuộc sở hữu của Công ty và hiện chưa có thế chấp tại NH nào.\n- Thời hạn cho vay bao gồm 3 tháng ân hạn và thời hạn thu nợ gốc. Thời hạn thu nợ gốc phụ thuộc vào nguồn trả nợ từ DA mang lại bình quân hàng năm, trả nợ theo tỷ lệ tham gia của vốn vay theo DA.\n- Lãi suất vay được thỏa thuận theo quy định hiện hành, thu lãi hàng tháng.\nIII. Yêu cầu: Xác định số tiền NHTM có thể thu nợ gốc hàng năm nếu số tiền cho vay DA là 20 tỷ đ?",
    "options": [
      {
        "id": "A",
        "text": "2,5 tỷ đ"
      },
      {
        "id": "B",
        "text": "2,875 tỷ đ"
      },
      {
        "id": "C",
        "text": "3,5 tỷ đ"
      },
      {
        "id": "D",
        "text": "3,25 tỷ đ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_52",
    "type": "multiple_choice",
    "content": "Câu 52: NHTM B nhận được hồ sơ vay vốn của Công ty Thái Dương để đầu tư TSCĐ cho việc tăng quy mô kinh doanh.\nI. Tóm tắt thông tin dự án:\n- Tên dự án: Đầu tư máy móc mở rộng dây chuyền sản xuất đồ gỗ dân dụng.\n- Vốn đầu tư: 40 tỷ đồng để mua máy móc. Máy móc sử dụng trong 20 năm, khấu hao đều.\n- Nguồn vốn cho DA và khả năng trả nợ: Nguồn vốn xin vay 60% (tức 24 tỷ đồng), còn lại là vốn Công ty tự bố trí.\n- Nguồn trả nợ gốc là lợi nhuận sau thuế của DA và tiền khấu hao máy móc của DA.\n- Dự kiến DA cần 3 tháng mua sắm, lắp đặt máy móc, sau đó đi vào sản xuất kinh doanh.\n- Hàng năm dự kiến doanh thu, chi phí bình quân như sau:\n+ Doanh thu thuần: 9 tỷ đồng\n+ Chi phí sản phẩm tiêu thụ: 3,25 tỷ đồng\n+ Chi phí khấu hao máy móc: 2 tỷ đồng\n+ Thuế thu nhập doanh nghiệp: 20%.\n- HĐQT Công ty đã phê duyệt DAĐT, phương án bố trí vốn và dự toán thu nhập, chi phí như trên.\n- Tài sản bảo đảm là giá trị còn lại của nhà cửa hiện có, theo đó: nguyên giá của nhà cửa là 130 tỷ đồng, đã khấu hao 90 tỷ đồng.\nII. Thẩm định của Ngân hàng\n- Chấp nhận tính pháp lý, tính khả thi của DA.\n- Có thể bố trí nguồn vốn để cho vay nhưng yêu cầu Công ty phải có vốn đối ứng.\n- Mức cho vay tối đa bằng 50% giá trị còn lại của tài sản đảm bảo tiền vay nếu là nhà cửa thuộc sở hữu của Công ty và hiện chưa có thế chấp tại NH nào.\n- Thời hạn cho vay bao gồm 3 tháng ân hạn và thời hạn thu nợ gốc. Thời hạn thu nợ gốc phụ thuộc vào nguồn trả nợ từ DA mang lại bình quân hàng năm, trả nợ theo tỷ lệ tham gia của vốn vay theo DA.\n- Lãi suất vay được thỏa thuận theo quy định hiện hành, thu lãi hàng tháng.\nIII. Yêu cầu: Tính thời hạn cho vay tối đa với DA, nếu NHTM thu theo tỷ lệ tham gia của vốn vay (20 tỷ đồng)? Nếu Công ty muốn rút thời hạn vay ngắn nhất có thể thì thời hạn này là bao lâu?",
    "options": [
      {
        "id": "A",
        "text": "Tối đa 96 tháng và tối thiểu 51 tháng"
      },
      {
        "id": "B",
        "text": "Tối đa 96 tháng và tối thiểu 54 tháng"
      },
      {
        "id": "C",
        "text": "Tối đa 99 tháng và tối thiểu 51 tháng"
      },
      {
        "id": "D",
        "text": "Tối đa 99 tháng và tối thiểu 54 tháng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_53",
    "type": "multiple_choice",
    "content": "Câu 53: NHTM A nhận được hồ sơ vay vốn bổ sung vốn lưu động (VLĐ) cho quý II sắp tới của Công ty B, hình thức vay theo hạn mức tín dụng, duy trì trong 1 quý. Hồ sơ tóm tắt như sau:\nI. Kế hoạch kinh doanh quý II:\n- Nhu cầu VLĐ tăng thêm: 10 tỷ so với VLĐ hiện có.\n- Nợ vay dài hạn cũ chưa phải trả gốc, nợ ngắn hạn sẽ chiếm dụng tạm thời 2 tỷ.\n- Dùng 500 triệu đồng mua thêm ô tô vận tải.\nI. Bảng cân đối kế toán Công ty cuối quý I:\nBẢNG CÂN ĐỐI KẾ TOÁN (Tóm tắt)\nĐV: triệu đồng\n[Bảng cân đối kế toán cuối quý I — ĐV: triệu đồng]\n• TÀI SẢN (Tổng cộng: 73.500):\n  A. Tài sản ngắn hạn (VLĐ): 30.300\n  B. Tài sản dài hạn: 43.200\n    1. Nguyên giá TSCĐ: 55.200\n    2. Khấu hao lũy kế: (12.000)\n• NGUỒN VỐN (Tổng cộng: 73.500):\n  A. Nợ phải trả: 25.000\n    1. Nợ ngắn hạn: 5.000\n    2. Vay dài hạn: 20.000\n  B. Vốn chủ sở hữu: 48.500\nII. NHTM A phân tích kế hoạch kinh doanh:\n- Công ty đủ tín nhiệm, đủ tài sản đảm bảo cho nợ vay ngắn hạn.\n- Quý II Công ty có thể chiếm dụng hợp lý các khoản phải trả là 2 tỷ dùng cho VLĐ.\nYêu cầu: Hãy xác định hạn mức tín dụng có thể cho Công ty vay sử dụng trong quý II (sau khi sử dụng hết nguồn vốn Công ty tự bố trí được) và nguồn tiền trả nợ cho hạn mức được vay Công ty lấy từ đâu?",
    "options": [
      {
        "id": "A",
        "text": "13,5 tỷ đ và nguồn trả nợ Công ty lấy từ doanh thu tiêu thụ sản phẩm nộp vào tài khoản vay theo hạn mức tín dụng"
      },
      {
        "id": "B",
        "text": "15,5 tỷ đ và nguồn trả nợ Công ty lấy từ doanh thu tiêu thụ sản phẩm nộp vào tài khoản vay theo hạn mức tín dụng"
      },
      {
        "id": "C",
        "text": "15,0 tỷ đ và nguồn trả nợ Công ty lấy từ lợi nhuận kinh doanh và vốn chiếm dụng tạm thời hợp lý"
      },
      {
        "id": "D",
        "text": "13,5 tỷ đ và nguồn trả nợ Công ty lấy từ lợi nhuận kinh doanh và nợ dài hạn chưa phải trả gốc"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_54",
    "type": "multiple_choice",
    "content": "Câu 54: Một Công ty đề nghị NHTM A cho vay bổ sung vốn VLĐ ngắn hạn cho nhu cầu kinh doanh mở rộng của kỳ sắp tới. Tình hình của Công ty như sau:\n1. Tình hình tài chính hiện tại (đơn vị: triệu đồng)\n- Vốn chủ sở hữu: 150.000. Không có nợ vay dài hạn và ngắn hạn.\n- Vốn chủ sở hữu đã sử dụng cho:\n+ Đầu tư TSCĐ: nguyên giá 100.000, đã thu hồi từ khấu hao 60.000.\n+ Góp vốn với Công ty khác: 15.000.\n+ Chi phí xây dựng cơ bản dở dang: 16.000.\n+ Còn lại dùng cho vốn lưu động (VLĐ).\n2. Kế hoạch kinh doanh và tài chính kỳ tới (đơn vị: triệu đồng)\n- Tăng mặt hàng kinh doanh nên VLĐ cần tăng thêm 10% so với số VLĐ hiện tại.\n- Dùng vốn chủ sở hữu bỏ thêm 4.000 vào công trình xây dựng cơ bản dở dang để hoàn thành.\n- Số VLĐ còn thiếu xin vay Ngân hàng toàn bộ theo hình thức vay từng lần, có tài sản đảm bảo trị giá chưa thế chấp, cầm cố tại Ngân hàng nào. Nguồn trả nợ dần từ doanh thu trong thời hạn 3 tháng.\n- Vốn ngắn hạn chiếm dụng tạm thời như cũ: 11.000.\n3. Phân tích của Ngân hàng:\n- Nhu cầu VLĐ kỳ tới của Công ty là cần thiết, tính đúng.\n- Kỳ tới Công ty còn sử dụng được nguồn nợ ngắn hạn chiếm dụng tạm thời như kỳ trước: 11.000.\n- Ngân hàng có thể cho vay bổ sung VLĐ còn thiếu, sau khi Công ty tận dụng hết nguồn vốn chủ sở hữu còn lại và nguồn chiếm dụng tạm thời ngắn hạn.\nYêu cầu: Nếu Công ty chấp nhận ý kiến của Ngân hàng thì hãy tính: Số VLĐ hiện tại Công ty có bao nhiêu (từ vốn chủ sở hữu còn lại và nợ ngắn hạn chiếm dụng) và Số VLĐ cần thiết của kỳ tới?",
    "options": [
      {
        "id": "A",
        "text": "79.000 trđ và 86.900 trđ"
      },
      {
        "id": "B",
        "text": "90.000 trđ và 99.000 trđ"
      },
      {
        "id": "C",
        "text": "95.000 trđ và 104.500 trđ"
      },
      {
        "id": "D",
        "text": "94.000 trđ và 103.400 trđ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_55",
    "type": "multiple_choice",
    "content": "Câu 55: Một Công ty đề nghị NHTM A cho vay bổ sung vốn VLĐ ngắn hạn cho nhu cầu kinh doanh mở rộng của kỳ sắp tới. Tình hình của Công ty như sau:\n1. Tình hình tài chính hiện tại (đơn vị: triệu đồng)\n- Vốn chủ sở hữu: 150.000. Không có nợ vay dài hạn và ngắn hạn.\n- Vốn chủ sở hữu đã sử dụng cho:\n+ Đầu tư TSCĐ: nguyên giá 100.000, đã thu hồi từ khấu hao 60.000.\n+ Góp vốn với Công ty khác: 15.000.\n+ Chi phí xây dựng cơ bản dở dang: 16.000.\n+ Còn lại dùng cho vốn lưu động (VLĐ).\n2. Kế hoạch kinh doanh và tài chính kỳ tới (đơn vị: triệu đồng)\n- Tăng mặt hàng kinh doanh nên VLĐ cần tăng thêm 10% so với số VLĐ hiện tại.\n- Dùng vốn chủ sở hữu bỏ thêm 4.000 vào công trình xây dựng cơ bản dở dang để hoàn thành.\n- Số VLĐ còn thiếu xin vay Ngân hàng toàn bộ theo hình thức vay từng lần, có tài sản đảm bảo trị giá chưa thế chấp, cầm cố tại Ngân hàng nào. Nguồn trả nợ dần từ doanh thu trong thời hạn 3 tháng.\n- Vốn ngắn hạn chiếm dụng tạm thời như cũ: 11.000.\n3. Phân tích của Ngân hàng:\n- Nhu cầu VLĐ kỳ tới của Công ty là cần thiết, tính đúng.\n- Kỳ tới Công ty còn sử dụng được nguồn nợ ngắn hạn chiếm dụng tạm thời như kỳ trước: 11.000.\n- Ngân hàng có thể cho vay bổ sung VLĐ còn thiếu, sau khi Công ty tận dụng hết nguồn vốn chủ sở hữu còn lại và nguồn chiếm dụng tạm thời ngắn hạn.\nYêu cầu: Nếu Công ty chấp nhận ý kiến của Ngân hàng thì hãy tính: Tổng nguồn vốn mà Công ty tận dụng được cho VLĐ kỳ tới (từ vốn chủ sở hữu và nợ chiếm dụng ngắn hạn) và Số VLĐ Ngân hàng có thể cho vay?",
    "options": [
      {
        "id": "A",
        "text": "86.000 trđ và 13.000 trđ"
      },
      {
        "id": "B",
        "text": "90.000 trđ và 9.000 trđ"
      },
      {
        "id": "C",
        "text": "79.000 trđ và 20.000 trđ"
      },
      {
        "id": "D",
        "text": "99.000 trđ và 13.000 trđ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_56",
    "type": "multiple_choice",
    "content": "Câu 56: Một Công ty thương mại là khách hàng thường xuyên, có tín nhiệm cao, gửi đến NHTM A xin vay ngắn hạn để bổ sung vốn lưu động (VLĐ) cho kỳ tới do nhu cầu kinh doanh mở rộng.\nI. Phương án kinh doanh kỳ tới và tình hình tài chính hiện tại:\n1. Chi phí kinh doanh kỳ tới tăng thêm (VLĐ): 80 tỷ đồng so với VLĐ hiện tại.\n2. Tổng nguồn vốn hiện có 850 tỷ, trong đó:\n- Vốn chủ sở hữu: 600 tỷ\n- Nợ phải trả các loại: 250 tỷ (trong đó nợ vay dài hạn 80 tỷ, nợ ngắn hạn 170 tỷ).\n3. Sử dụng vốn hiện tại 820 tỷ, trong đó:\n- Dùng đầu tư tài sản cố định (TSCĐ): theo nguyên giá 500 tỷ, đã khấu hao lũy kế 120 tỷ.\n- Đã chi phí cho công trình xây dựng cơ bản dở dang 20 tỷ.\n- Còn lại dùng cho VLĐ.\n4. Sử dụng vốn kỳ tới:\n- Đầu tư tiếp cho công trình xây dựng cơ bản dở dang 10 tỷ.\n- Trả bớt các khoản nợ: 200 tỷ, nhưng chiếm dụng ngắn hạn được tổng số 280 tỷ.\nII. Phân tích của Ngân hàng:\n1. Nhu cầu VLĐ tăng sắp tới là có cơ sở, hợp lý.\n2. Kỳ tới nguồn vốn nợ phải trả ngắn hạn chiếm dụng được đủ bù đắp cho số nợ phải trả bớt 200 tỷ nhưng vẫn còn thêm được 80 tỷ dùng cho VLĐ.\n3. Có thể cho vay tín chấp.\nYêu cầu: Xác định số VLĐ Công ty hiện có và sẽ có trong kỳ tới?",
    "options": [
      {
        "id": "A",
        "text": "430 tỷ đ và 510 tỷ đ"
      },
      {
        "id": "B",
        "text": "470 tỷ đ và 540 tỷ đ"
      },
      {
        "id": "C",
        "text": "450 tỷ đ và 520 tỷ đ"
      },
      {
        "id": "D",
        "text": "470 tỷ đ và 520 tỷ đ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_57",
    "type": "multiple_choice",
    "content": "Câu 57: Một Công ty thương mại là khách hàng thường xuyên, có tín nhiệm cao, gửi đến NHTM A xin vay ngắn hạn để bổ sung vốn lưu động (VLĐ) cho kỳ tới do nhu cầu kinh doanh mở rộng.\n1. Phương án kinh doanh kỳ tới và tình hình tài chính hiện tại:\n- Chi phí kinh doanh kỳ tới tăng thêm (VLĐ): 80 tỷ đồng so với VLĐ hiện tại.\n- Tổng nguồn vốn hiện có 850 tỷ, trong đó:\n+ Vốn chủ sở hữu: 600 tỷ\n+ Nợ phải trả các loại: 250 tỷ (trong đó nợ vay dài hạn 80 tỷ, nợ ngắn hạn 170 tỷ).\n- Sử dụng vốn hiện tại 820 tỷ, trong đó:\n+ Dùng đầu tư tài sản cố định (TSCĐ): theo nguyên giá 500 tỷ, đã khấu hao lũy kế 120 tỷ.\n+ Đã chi phí cho công trình xây dựng cơ bản dở dang 20 tỷ.\n+ Còn lại dùng cho VLĐ.\n- Sử dụng vốn kỳ tới:\n+ Đầu tư tiếp cho công trình xây dựng cơ bản dở dang 10 tỷ.\n+ Trả bớt các khoản nợ: 200 tỷ, nhưng chiếm dụng ngắn hạn được tổng số 280 tỷ.\n2. Phân tích của Ngân hàng:\n- Nhu cầu VLĐ tăng sắp tới là có cơ sở, hợp lý.\n- Kỳ tới nguồn vốn nợ phải trả ngắn hạn chiếm dụng được đủ bù đắp cho số nợ phải trả bớt 200 tỷ nhưng vẫn còn thêm được 80 tỷ dùng cho VLĐ.\n- Có thể cho vay tín chấp.\nYêu cầu: Xác định nhu cầu VLĐ kỳ tới? Số VLĐ Ngân hàng có thể cho vay là bao nhiêu?",
    "options": [
      {
        "id": "A",
        "text": "530 tỷ đ và 10 tỷ đ"
      },
      {
        "id": "B",
        "text": "520 tỷ đ và 20 tỷ đ"
      },
      {
        "id": "C",
        "text": "530 tỷ đ và 20 tỷ đ"
      },
      {
        "id": "D",
        "text": "520 tỷ đ và 10 tỷ đ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_58",
    "type": "multiple_choice",
    "content": "Câu 58: Một NHTM nhận được hồ sơ vay vốn lưu động (VLĐ) theo hình thức hạn mức tín dụng, duy trì trong quý I/năm N+1 của Công ty thiết bị chiếu sáng Hoa Mai. Tóm tắt hồ sơ vay vốn như sau:\nI. Phương án kinh doanh quý I/năm N+1:\n- Nhu cầu VLĐ để mở rộng kinh doanh tăng thêm 2.600 triệu đồng so với năm trước, chủ yếu là chi phí kinh doanh.\n- Nợ cũ dài hạn phải trả: 1.500 triệu đồng.\n- Mua thêm phương tiện vận tải: 2.500 triệu đồng.\n- Có thể sử dụng các nguồn chiếm dụng tạm thời bình quân 8.000 triệu đồng, giảm so với cuối năm 11.000 triệu đồng.\nII.Tình hình tài chính Công ty cuối năm N:\nBẢNG CÂN ĐỐI KẾ TOÁN (Tóm tắt)\nĐV: triệu đồng\n[Bảng cân đối kế toán cuối năm N — ĐV: triệu đồng]\n• TÀI SẢN (Tổng cộng: 66.800):\n  A. Tài sản ngắn hạn (VLĐ): 26.000\n  B. Tài sản dài hạn: 40.800\n    1. Nguyên giá TSCĐ: 45.600\n    2. Khấu hao lũy kế: (6.800)\n    3. Đầu tư trái phiếu Chính phủ (còn hạn 2 năm): 2.000\n• NGUỒN VỐN (Tổng cộng: 66.800):\n  A. Nợ phải trả: 26.000\n    1. Nợ ngắn hạn: 19.000\n    2. Vay dài hạn: 7.000\n  B. Vốn chủ sở hữu: 40.800\nIII. Ngân hàng phân tích tài chính và phương án kinh doanh, nhận thấy:\n- Nhu cầu VLĐ kỳ tới tính toán hợp lý, chính xác.\n- Công ty vẫn có thể tự sắp xếp một phần VLĐ, phần còn thiếu Ngân hàng sẽ cho vay.\n- Công ty không có nợ quá hạn. Tài sản đảm bảo tiền vay có giá trị lớn, chưa cầm cố, thế chấp khoản vay nào và cao hơn nhiều so với giá trị nợ sẽ vay.\nYêu cầu: Nếu khách hàng chấp nhận thỏa thuận trên đây thì hạn mức tín dụng quý I/năm N+1 là bao nhiêu?",
    "options": [
      {
        "id": "A",
        "text": "28.600 trđ"
      },
      {
        "id": "B",
        "text": "25.600 trđ"
      },
      {
        "id": "C",
        "text": "17.600 trđ"
      },
      {
        "id": "D",
        "text": "21.600 trđ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_59",
    "type": "multiple_choice",
    "content": "Câu 59: Công ty thiết bị chiếu sáng xin vay NHTM – B để bổ sung vốn lưu động (VLĐ) kinh doanh kỳ tới, do nhu cầu mở rộng mặt hàng sản xuất. Tình hình của Công ty như sau:\n1. Nguồn vốn và sử dụng vốn hiện tại (đơn vị: triệu đồng)\n- Vốn chủ sở hữu: 180.000\n- Nợ phải trả: 120.000, trong đó:\n+ Nợ ngắn hạn chiếm dụng hợp pháp: 40.000.\n+ Vay dài hạn: 80.000\n- Sử dụng vốn:\n+ Đầu tư vào tài sản cố định (TSCĐ): 190.000 (giá trị còn lại TSCĐ).\n+ Chi phí xây dựng cơ bản dở dang: 20.000\n+ Còn lại dùng cho VLĐ.\n2. Phương án kinh doanh và bố trí vốn kỳ tới (đơn vị: triệu đồng)\n- VLĐ cần tăng thêm 10% so với số vốn hiện tại do chi phí để mở rộng thêm mặt hàng mới.\n- Dùng vốn chủ sở hữu bỏ thêm vào công trình xây dựng dở dang là: 2.000\n- Khoản nợ dài hạn 80.000 phải trả nợ đến hạn một phần là 5.000\n- Nợ ngắn hạn chiếm dụng hợp pháp 40.000, kỳ tới phải giảm bớt 10.000 chỉ còn 30.000\n- Số VLĐ còn thiếu xin vay Ngân hàng theo hình thức vay từng lần, có tài sản đảm bảo hợp pháp, chưa cầm cố, thế chấp.\n3. Phân tích của Ngân hàng\n- Nhu cầu VLĐ kỳ tới là hợp lý\n- Công ty phải tận dụng nguồn vốn có thể sắp xếp được, số thiếu Ngân hàng sẽ cho vay.\nYêu cầu: Xác định số VLĐ Công ty có tại thời điểm hiện tại và nhu cầu VLĐ kỳ tới?",
    "options": [
      {
        "id": "A",
        "text": "90.000 trđ và 99.000 trđ"
      },
      {
        "id": "B",
        "text": "110.000 trđ và 121.000 trđ"
      },
      {
        "id": "C",
        "text": "95.000 trđ và 104.500 trđ"
      },
      {
        "id": "D",
        "text": "97.000 trđ và 106.700 trđ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_60",
    "type": "multiple_choice",
    "content": "Câu 60: Công ty thiết bị chiếu sáng xin vay NHTM – B để bổ sung vốn lưu động (VLĐ) kinh doanh kỳ tới, do nhu cầu mở rộng mặt hàng sản xuất. Tình hình của Công ty như sau:\n1. Nguồn vốn và sử dụng vốn hiện tại (đơn vị: triệu đồng)\n- Vốn chủ sở hữu: 180.000\n- Nợ phải trả: 120.000, trong đó:\n+ Nợ ngắn hạn chiếm dụng hợp pháp: 40.000.\n+ Vay dài hạn: 80.000\n- Sử dụng vốn:\n+ Đầu tư vào tài sản cố định (TSCĐ): 190.000 (giá trị còn lại TSCĐ).\n+ Chi phí xây dựng cơ bản dở dang: 20.000\n+ Còn lại dùng cho VLĐ.\n2. Phương án kinh doanh và bố trí vốn kỳ tới (đơn vị: triệu đồng)\n- VLĐ cần tăng thêm 10% so với số vốn hiện tại do chi phí để mở rộng thêm mặt hàng mới.\n- Dùng vốn chủ sở hữu bỏ thêm vào công trình xây dựng dở dang là: 2.000\n- Khoản nợ dài hạn 80.000 phải trả nợ đến hạn một phần là 5.000\n- Nợ ngắn hạn chiếm dụng hợp pháp 40.000, kỳ tới phải giảm bớt 10.000 chỉ còn 30.000\n- Số VLĐ còn thiếu xin vay Ngân hàng theo hình thức vay từng lần, có tài sản đảm bảo hợp pháp, chưa cầm cố, thế chấp.\n3. Phân tích của Ngân hàng\n- Nhu cầu VLĐ kỳ tới là hợp lý\n- Công ty phải tận dụng nguồn vốn có thể sắp xếp được, số thiếu Ngân hàng sẽ cho vay.\nYêu cầu: Xác định số VLĐ Công ty tự bố trí được cho kỳ tới và Số VLĐ Ngân hàng có thể cho vay là bao nhiêu?",
    "options": [
      {
        "id": "A",
        "text": "75.000 trđ và 26.000 trđ"
      },
      {
        "id": "B",
        "text": "78.000 trđ và 21.000 trđ"
      },
      {
        "id": "C",
        "text": "80.000 trđ và 19.000 trđ"
      },
      {
        "id": "D",
        "text": "73.000 trđ và 26.000 trđ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_61",
    "type": "multiple_choice",
    "content": "Câu 61: Trong tháng 03/năm N, NHTM B nhận được hồ sơ xin vay bổ sung vốn lưu động (VLĐ) cho hoạt động kinh doanh quý II/năm N của Công ty nông sản thực phẩm. Tóm tắt hồ sơ vay vốn như sau:\n1. Kế hoạch kinh doanh quý II/năm N:\n- Nhu cầu VLĐ cần có: 20.400 triệu đồng (trong đó có 2.000 triệu là nhu cầu vay để kinh doanh chứng khoán)\n- Cần mua thêm máy chế biến mới: 1.600 triệu đồng.\n- Bỏ vốn thêm 1.000 triệu đồng để hoàn thiện công trình xây dựng dở dang là xưởng chế biến nông sản.\n- Góp vốn với một Công ty liên kết 2.000 triệu đồng.\n2. Tình hình tài chính Công ty hiện tại:\nBẢNG CÂN ĐỐI KẾ TOÁN (Tóm tắt)\nĐV: triệu đồng\n[Bảng cân đối kế toán hiện tại — ĐV: triệu đồng]\n• TÀI SẢN (Tổng cộng: 68.500):\n  A. Tài sản ngắn hạn (VLĐ): 14.000\n  B. Tài sản dài hạn: 54.500\n    1. Nguyên giá TSCĐ: 64.600\n    2. Khấu hao lũy kế: (12.100)\n    3. Xây dựng cơ bản dở dang: 2.000\n• NGUỒN VỐN (Tổng cộng: 68.500):\n  A. Nợ phải trả: 2.400\n    1. Nợ ngắn hạn: 2.400\n    2. Vay dài hạn: 0\n  B. Vốn chủ sở hữu: 66.100\n3. Phân tích phương án kinh doanh và tình hình tài chính, Ngân hàng nhận thấy:\n- Nhu cầu VLĐ tính toán có cơ sở, hợp lý, tuy nhiên có nhu cầu Ngân hàng không thể cho vay.\n- Công ty vẫn còn khả năng sử dụng nguồn vốn ngắn hạn chiếm dụng tạm thời cho kỳ tới, theo tính toán của Ngân hàng khoảng 4.400 triệu đồng.\n- Công ty có đủ tài sản đảm bảo tiền vay và không có nợ quá hạn, xin duy trì hạn mức vay trong quý II/năm N, sau khi đã loại trừ phần vốn Công ty tự lo được.\nYêu cầu: Xem xét nhu cầu vốn nào Ngân hàng không thể cho vay theo quy định? Nếu Công ty chấp nhận ý kiến đánh giá của Ngân hàng thì hạn mức tín dụng xác định là bao nhiêu?",
    "options": [
      {
        "id": "A",
        "text": "Phần vốn không thể cho vay: là khoản vay 2.000 trđ để KD chứng khoán (NHNN có quy định cấm cho vay); Hạn mức tín dụng NHTM có thể cho vay là 8.000 trđ"
      },
      {
        "id": "B",
        "text": "Phần vốn không thể cho vay: là khoản vay 2.000 trđ để KD chứng khoán (NHNN có quy định cấm cho vay); Hạn mức tín dụng NHTM có thể cho vay là 8.600 trđ"
      },
      {
        "id": "C",
        "text": "Phần vốn không thể cho vay: là khoản vay 2.000 trđ để KD chứng khoán (NHNN có quy định cấm cho vay); Hạn mức tín dụng NHTM có thể cho vay là 7.000 trđ"
      },
      {
        "id": "D",
        "text": "Không có phần vốn không thể cho vay: tất cả các nhu cầu vay của Công ty đều hợp pháp và hợp lệ; Hạn mức tín dụng NHTM có thể cho vay là 7.000 trđ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_62",
    "type": "multiple_choice",
    "content": "Câu 62: Một Công ty gửi đến NHTM A hồ sơ xin vay để đầu tư một dự án sản xuất mặt hàng mới.\nI. Tóm tắt dự án:\n- Tên dự án: Đầu tư thiết bị sản xuất mặt hàng nông sản xuất khẩu.\n- Tổng vốn đầu tư: 50 tỷ đồng, trong đó 45 tỷ đồng để mua sắm thiết bị, máy móc (tài sản cố định), còn lại là vốn lưu động 5 tỷ đồng.\n- Nguồn vốn đầu tư: Công ty tự bố trí toàn bộ vốn lưu động 5 tỷ, còn xin vay toàn bộ 45 tỷ để mua sắm tài sản cố định (TSCĐ). Công ty dùng 100% nguồn thu của dự án để trả nợ gốc.\nII. Thẩm định của Ngân hàng cho thấy:\n- Hồ sơ pháp lý của chủ đầu tư và của dự án là hợp pháp, hợp lệ. Dự án là khả thi.\n- Về tài chính: Dự án đi vào sản xuất thì hàng năm tạo ra lợi nhuận sau thuế 2.500 triệu đồng, cùng 2.000 triệu đồng tiền khấu hao, dùng toàn bộ để trả nợ gốc.\n- Tài sản đảm bảo là bất động sản, giá trị hiện tại là 320 tỷ đồng, chưa thế chấp tại ngân hàng nào. Ngân hàng có quy định nội bộ là không cho vay quá 30% giá trị tài sản đảm bảo là bất động sản.\n- Có thể giải ngân ngay 1 lần vốn vay để Công ty mua máy móc. Thời gian ân hạn cần 4 tháng để mua sắm, lắp đặt, chạy thử, sau 4 tháng ân hạn sẽ thu nợ gốc kỳ 1. Nợ gốc thu đều nhau 3 tháng 1 lần vào ngày 25, cùng với ngày thu lãi. Tiền lãi thu hàng tháng.\n- Lãi suất cho vay là 9%/năm, cố định trong 12 tháng kể từ ngày giải ngân, sau đố đôi bên sẽ điều chỉnh lãi suất theo diễn biến của thị trường.\nYêu cầu: Nếu Công ty chấp thuận theo ý kiến thẩm định của Ngân hàng như trên, hãy tính toán Số tiền có thể cho vay dự án và Thời hạn cho vay (tính cả ân hạn) là bao lâu?",
    "options": [
      {
        "id": "A",
        "text": "45 tỷ đ và 124 tháng"
      },
      {
        "id": "B",
        "text": "45 tỷ đ và 120 tháng"
      },
      {
        "id": "C",
        "text": "50 tỷ đ và 114 tháng"
      },
      {
        "id": "D",
        "text": "50 tỷ đ và 112 tháng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_63",
    "type": "multiple_choice",
    "content": "Câu 63: Một Công ty gửi đến NHTM A hồ sơ xin vay để đầu tư dự án sản xuất mặt hàng mới.\n1 .Tóm tắt dự án:\n- Tên dự án: Đầu tư thiết bị sản xuất mặt hàng nông sản xuất khẩu.\n- Tổng vốn đầu tư: 50 tỷ đồng, trong đó 45 tỷ đồng để mua sắm thiết bị, máy móc (tài sản cố định), còn lại là vốn lưu động 5 tỷ đồng.\n- Nguồn vốn đầu tư: Công ty tự bố trí toàn bộ vốn lưu động 5 tỷ, còn xin vay toàn bộ 45 tỷ để mua sắm tài sản cố định (TSCĐ). Công ty dùng 100% nguồn thu của dự án để trả nợ gốc.\n2. Thẩm định của Ngân hàng cho thấy:\n- Hồ sơ pháp lý của chủ đầu tư và của dự án là hợp pháp, hợp lệ. Dự án là khả thi.\n- Về tài chính: Dự án đi vào sản xuất thì hàng năm tạo ra lợi nhuận sau thuế 2.500 triệu đồng, cùng 2.000 triệu đồng tiền khấu hao, dùng toàn bộ để trả nợ gốc.\n- Tài sản đảm bảo là bất động sản, giá trị hiện tại là 320 tỷ đồng, chưa thế chấp tại ngân hàng nào. Ngân hàng có quy định nội bộ là không cho vay quá 30% giá trị tài sản đảm bảo là bất động sản.\n- Có thể giải ngân ngay 1 lần vốn vay để Công ty mua máy móc. Thời gian ân hạn cần 4 tháng để mua sắm, lắp đặt, chạy thử, sau 4 tháng ân hạn sẽ thu nợ gốc kỳ 1. Nợ gốc thu đều nhau 3 tháng 1 lần vào ngày 25, cùng với ngày thu lãi. Tiền lãi thu hàng tháng.\n- Lãi suất cho vay là 9%/năm, cố định trong 12 tháng kể từ ngày giải ngân, sau đó đôi bên sẽ điều chỉnh lãi suất theo diễn biến của thị trường.\nYêu cầu: Nếu Công ty chấp thuận theo ý kiến thẩm định của Ngân hàng như trên, hãy tính toán Số kỳ phải thu nợ gốc? Ngày giải ngân là 25/03/năm N thì ngày thu nợ gốc đầu tiên là ngày nào? (Biết rằng thời hạn cho vay là 124 tháng kể cả thời gian ân hạn)",
    "options": [
      {
        "id": "A",
        "text": "41 kỳ và ngày 25/6/N"
      },
      {
        "id": "B",
        "text": "40 kỳ và ngày 25/7/N"
      },
      {
        "id": "C",
        "text": "41 kỳ và ngày 25/7/N"
      },
      {
        "id": "D",
        "text": "40 kỳ và ngày 25/6/N"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_64",
    "type": "multiple_choice",
    "content": "Câu 64: Công ty Thương mại Lan Minh gửi tới NHTM – B hồ sơ vay vốn đầu tư 1 dự án kinh doanh các mặt hàng mới.\nI. Tóm tắt dự án:\n- Tên dự án: Đầu tư xây dựng chuỗi cửa hàng bán lẻ.\n- Tổng vốn đầu tư: 40 tỷ đồng, toàn bộ để đầu tư công trình nhà cửa (TSCĐ)\n- Nguồn vốn đầu tư: xin vay toàn bộ 40 tỷ đồng và dùng toàn bộ nguồn thu của dự án để trả nợ gốc vay.\nII. Thẩm định của Ngân hàng cho thấy:\n- Hồ sơ pháp lý của chủ đầu tư và của dự án là hợp pháp, hợp lệ. Mặt bằng đã có, sẵn sàng cho dự án. Dự án là khả thi.\n- Về tài chính: năng lực tài chính của Công ty tốt. Dự án đi vào kinh doanh sẽ tạo ra lợi nhuận sau thuế hàng năm 2.000 triệu đồng và khấu hao đều hàng năm 3.000 triệu đồng. Tuy nhiên, Công ty phải tự bỏ vốn cho dự án 10 tỷ đồng làm vốn đối ứng.\n- Tài sản đảm bảo là giá trị còn lại của các TSCĐ là máy móc, thiết bị, nhà cửa, tổng số là 400 tỷ đồng, Ngân hàng chỉ cho vay tối đa 50% giá trị tài sản đảm bảo nói trên.\n- Giải ngân theo tiến độ thực hiện công trình: lần thứ nhất giải ngân 50% vốn vay vào ngày 25/03/năm N. Lần thứ hai giải ngân nốt 50% vào 25/06/năm N, sau khi kiểm tra việc sử dụng vốn lần trước không vi phạm hợp đồng.\n- Dự án không có thời gian ân hạn, trả lãi hàng tháng vào ngày 25 và trả gốc 3 tháng 1 lần, cùng ngày tính lãi. Lãi suất vay 9%/năm, duy trì trong 12 tháng kể từ lần giải ngân thứ nhất, sau đó đôi bên sẽ điều chỉnh theo diễn biến của thị trường.\nYêu cầu: Nếu Công ty chấp thuận theo sự thẩm định của Ngân hàng như trên, bộ phận tín dụng hãy tính toán Số tiền có thể cho vay dự án và Thời hạn cho vay là bao lâu?",
    "options": [
      {
        "id": "A",
        "text": "40 tỷ đ và 96 tháng"
      },
      {
        "id": "B",
        "text": "30 tỷ đ và 96 tháng"
      },
      {
        "id": "C",
        "text": "40 tỷ đ và 72 tháng"
      },
      {
        "id": "D",
        "text": "30 tỷ đ và 72 tháng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_65",
    "type": "multiple_choice",
    "content": "Câu 65: Công ty Thương mại Lan Minh gửi tới NHTM – B hồ sơ vay vốn đầu tư dự án kinh doanh các mặt hàng mới.\nI. Tóm tắt dự án:\n- Tên dự án: Đầu tư xây dựng chuỗi cửa hàng bán lẻ.\n- Tổng vốn đầu tư: 40 tỷ đồng, toàn bộ để đầu tư công trình nhà cửa (TSCĐ)\n- Nguồn vốn đầu tư: xin vay toàn bộ 40 tỷ đồng và dùng toàn bộ nguồn thu của dự án để trả nợ gốc vay.\nII. Thẩm định của Ngân hàng cho thấy:\n- Hồ sơ pháp lý của chủ đầu tư và của dự án là hợp pháp, hợp lệ. Mặt bằng đã có, sẵn sàng cho dự án. Dự án là khả thi.\n- Về tài chính: năng lực tài chính của Công ty tốt. Dự án đi vào kinh doanh sẽ tạo ra lợi nhuận sau thuế hàng năm 2.000 triệu đồng và khấu hao đều hàng năm 3.000 triệu đồng. Tuy nhiên, Công ty phải tự bỏ vốn cho dự án 10 tỷ đồng làm vốn đối ứng.\n- Tài sản đảm bảo là giá trị còn lại của các TSCĐ là máy móc, thiết bị, nhà cửa, tổng số là 400 tỷ đồng, Ngân hàng chỉ cho vay tối đa 50% giá trị tài sản đảm bảo nói trên.\n- Giải ngân theo tiến độ thực hiện công trình: lần thứ nhất giải ngân 50% vốn vay vào ngày 25/03/năm N. Lần thứ hai giải ngân nốt 50% vào 25/06/năm N, sau khi kiểm tra việc sử dụng vốn lần trước không vi phạm hợp đồng.\n- Dự án không có thời gian ân hạn, trả lãi hàng tháng vào ngày 25 và trả gốc 3 tháng 1 lần, cùng ngày tính lãi. Lãi suất vay 9%/năm, duy trì trong 12 tháng kể từ lần giải ngân thứ nhất, sau đó đôi bên sẽ điều chỉnh theo diễn biến của thị trường.\nYêu cầu: Nếu Công ty chấp thuận theo sự thẩm định của Ngân hàng như trên, bộ phận tín dụng hãy tính toán Số kỳ thu nợ gốc và số tiền thu nợ gốc mỗi kỳ là bao nhiêu (Nếu số tiền NH cho vay là 30 tỷ đ và việc thu nợ gốc 03 tháng/lần số tiền đều nhau)",
    "options": [
      {
        "id": "A",
        "text": "24 kỳ và 1,25 tỷ đ/kỳ"
      },
      {
        "id": "B",
        "text": "32 kỳ và 0,9357 tỷ đ/kỳ"
      },
      {
        "id": "C",
        "text": "32 kỳ và 1,25 tỷ đ/kỳ"
      },
      {
        "id": "D",
        "text": "24 kỳ và 1,25 tỷ đ/kỳ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_66",
    "type": "multiple_choice",
    "content": "Câu 66: NHTM A nhận được hồ sơ vay vốn của Công ty cổ phần khai thác khoáng sản X, đề nghị vay vốn DAĐT mở rộng kinh doanh.\n1. Tóm tắt dự án:\n- Tên dự án: Dự án khai thác khoáng sản kim loại.\n- Chủ đầu tư: Công ty cổ phần khai thác khoáng sản X.\n- Tổng vốn đầu tư: 36 tỷ đồng, trong đó 30 tỷ đầu tư vào máy móc thiết bị khai khoáng, sàng lọc.\n- Nguồn vốn đầu tư: Công ty tự bố trí 6 tỷ cho các chi phí khác, còn 30 tỷ mua thiết bị máy móc (TSCĐ) xin vay ngân hàng dài hạn.\n- Dự án cần 6 tháng chuẩn bị khởi động, sau đó đi vào khai thác kinh doanh. Dự toán khấu hao đều thiết bị máy móc trong 15 năm, lợi nhuận sau thuế bình quân 1.750 triệu đồng/năm. Công ty mong muốn dùng 50% nguồn thu của dự án để trả nợ gốc, còn lãi trả hàng tháng tính vào chi phí kinh doanh.\nIII. Thẩm định của Ngân hàng cho thấy:\n- Dự án đã đủ điều kiện khởi động, hợp pháp, hợp lệ, khả thi.\n- Về tài chính: Công ty có năng lực tài chính tốt, Ngân hàng có thể cho vay 30 tỷ, dùng toàn bộ để mua máy móc thiết bị, đồng thời phải dùng 100% nguồn thu của dự án để trả nợ gốc.\n- Tài sản đảm bảo là giá trị tài sản hình thành từ vốn vay (Công ty được xếp hạng tín dụng hạng A).\n- Có thể ân hạn 6 tháng, hết 6 tháng phải trả nợ gốc kỳ 1 số tiền 5 tỷ, số gốc còn lại trả dần đều nhau 3 tháng 1 lần.\n- Lãi suất 10%/năm, cố định trong 1 năm, sau đó đôi bên thỏa thuận điều chỉnh lại lãi suất theo tình hình thị trường.\nYêu cầu: Trường hợp Công ty chấp nhận ý kiến thẩm định của Ngân hàng, bộ phận tín dụng hãy tính toán Số tiền có thể cho vay dự án và Thời hạn cho vay (kể cả ân hạn) là bao lâu?",
    "options": [
      {
        "id": "A",
        "text": "30 tỷ và 96 tháng"
      },
      {
        "id": "B",
        "text": "30 tỷ và 102 tháng"
      },
      {
        "id": "C",
        "text": "40 tỷ và 96 tháng"
      },
      {
        "id": "D",
        "text": "40 tỷ và 102 tháng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_67",
    "type": "multiple_choice",
    "content": "Câu 67: Công ty Thái Bình xin vay vốn lưu động theo hạn mức tín dụng 12 tháng. Nhu cầu VLĐ kê khai kỳ tới là 17 tỷ đồng, bao gồm: chi phí kinh doanh bình quân 10 tỷ đồng, nợ phải thu bình quân 5 tỷ đồng, và chi phí kinh doanh chứng khoán chưa niêm yết 2 tỷ đồng. Tình hình tài chính hiện tại: Vốn chủ sở hữu 30 tỷ đồng, nợ vay dài hạn 14 tỷ đồng, nợ phải trả ngắn hạn (phi ngân hàng) 6 tỷ đồng; Tài sản dài hạn ròng gồm TSCĐ còn lại 34 tỷ đồng (nguyên giá 41 tỷ - khấu hao 7 tỷ) và góp vốn liên doanh 6 tỷ đồng. Kỳ tới công ty dự kiến chiếm dụng ngắn hạn thêm được 2 tỷ đồng. Hạn mức tín dụng hợp lý NHTM có thể cấp cho Công ty Thái Bình là:",
    "options": [
      {
        "id": "A",
        "text": "3 tỷ"
      },
      {
        "id": "B",
        "text": "5 tỷ"
      },
      {
        "id": "C",
        "text": "15 tỷ"
      },
      {
        "id": "D",
        "text": "12 tỷ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_68",
    "type": "multiple_choice",
    "content": "Câu 68: Công ty CP Thanh Hà xin vay theo HMTD duy trì 6 tháng đầu năm N+1. Bảng CĐKT cuối năm N (đơn vị: triệu đồng): Tài sản ngắn hạn 9.000; Tài sản dài hạn ròng 18.000 (Nguyên giá 22.000, khấu hao lũy kế 4.000); Nợ ngắn hạn 5.000; Vay dài hạn 2.000; Vốn chủ sở hữu 20.000. Kế hoạch 6 tháng đầu năm N+1: Nhu cầu VLĐ tăng thêm 60% so với hiện có; đầu tư thêm máy móc thiết bị bằng VCSH 3.000 triệu đồng; nợ dài hạn và nợ ngắn hạn cũ chưa phải trả (tiếp tục sử dụng cho VLĐ). Hạn mức tín dụng tối đa NHTM có thể cấp là:",
    "options": [
      {
        "id": "A",
        "text": "5.400 triệu đồng"
      },
      {
        "id": "B",
        "text": "8.400 triệu đồng"
      },
      {
        "id": "C",
        "text": "9.400 triệu đồng"
      },
      {
        "id": "D",
        "text": "14.400 triệu đồng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_69",
    "type": "multiple_choice",
    "content": "Câu 69: Công ty CP Đồ gỗ Hoa Phượng có Bảng CĐKT ngày 31/12/N-1 (đơn vị: tỷ đồng): Tài sản ngắn hạn 180; Tài sản dài hạn 70 (gồm TSCĐ ròng 55 [nguyên giá 65, khấu hao lũy kế 10], góp vốn liên doanh 5, chi phí XDCB dở dang 10); Nợ ngắn hạn 20; Vay dài hạn 30; Vốn chủ sở hữu 200. Kế hoạch 6 tháng đầu năm N: Hoàn thiện công trình XDCB dở dang bằng nguồn vốn hiện có (không vay thêm dài hạn) hết 20 tỷ đồng; Nhu cầu VLĐ cần cho kinh doanh là 210 tỷ đồng; tiếp tục sử dụng toàn bộ nợ ngắn hạn cũ 20 tỷ đồng. Hạn mức tín dụng 6 tháng đầu năm N là:",
    "options": [
      {
        "id": "A",
        "text": "30 tỷ"
      },
      {
        "id": "B",
        "text": "40 tỷ"
      },
      {
        "id": "C",
        "text": "50 tỷ"
      },
      {
        "id": "D",
        "text": "70 tỷ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_70",
    "type": "multiple_choice",
    "content": "Câu 70: Công ty Thương mại Thanh Xuân lập kế hoạch tài chính năm N+1 (đơn vị: triệu đồng): Tài sản ngắn hạn 18.000; Tài sản dài hạn 36.000; Nợ phải trả ngắn hạn phi ngân hàng 6.000; Vay ngắn hạn NH dự kiến 4.000; Vay dài hạn 0; Vốn chủ sở hữu 44.000. Nếu NHTM yêu cầu Công ty phải tự sắp xếp giảm bớt 20% phần VLĐ chưa có nguồn bố trí bằng cách đẩy nhanh thu hồi nợ phải thu và giảm hàng tồn kho, thì Hạn mức tín dụng được duyệt là bao nhiêu?",
    "options": [
      {
        "id": "A",
        "text": "4.000 triệu đồng"
      },
      {
        "id": "B",
        "text": "3.200 triệu đồng"
      },
      {
        "id": "C",
        "text": "3.600 triệu đồng"
      },
      {
        "id": "D",
        "text": "2.800 triệu đồng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_71",
    "type": "multiple_choice",
    "content": "Câu 71: Công ty CP Khai thác khoáng sản X vay 30 tỷ đồng mua thiết bị (khấu hao đều 15 năm), LNST 1,75 tỷ/năm. Thời gian ân hạn 6 tháng. Hết 6 tháng ân hạn phải trả ngay nợ gốc kỳ 1 là 5 tỷ đồng, số gốc còn lại trả dần đều nhau 3 tháng/kỳ trong suốt thời gian thu nợ gốc xác định theo nguồn thu dự án (32 kỳ). Số tiền thu nợ gốc mỗi kỳ còn lại là:",
    "options": [
      {
        "id": "A",
        "text": "781,25 triệu đồng"
      },
      {
        "id": "B",
        "text": "937,50 triệu đồng"
      },
      {
        "id": "C",
        "text": "806,45 triệu đồng"
      },
      {
        "id": "D",
        "text": "750,00 triệu đồng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_72",
    "type": "multiple_choice",
    "content": "Câu 72: Một công ty đầu tư dự án 120 tỷ đồng (20 tỷ chi phí khác tự lo; 100 tỷ xin vay NHTM gồm 70 tỷ xây nhà xưởng khấu hao đều 25 năm và 30 tỷ mua thiết bị khấu hao đều 10 năm). Dự án tạo ra LNST 4,2 tỷ/năm (dùng 100% nguồn thu trả nợ). NHTM giải ngân 100 tỷ ngày 25/06/năm N, ân hạn 8 tháng, lãi suất 10%/năm (năm 365 ngày). Thời hạn thu nợ gốc và số tiền lãi phải thu vào ngày 25/02/năm N+1 (tính kỳ lãi 31 ngày từ 25/01 đến 25/02) là:",
    "options": [
      {
        "id": "A",
        "text": "10 năm; 833,33 triệu đồng"
      },
      {
        "id": "B",
        "text": "12 năm; 849,32 triệu đồng"
      },
      {
        "id": "C",
        "text": "10 năm; 849,32 triệu đồng"
      },
      {
        "id": "D",
        "text": "10 năm 8 tháng; 821,92 triệu đồng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_73",
    "type": "multiple_choice",
    "content": "Câu 73: Công ty CP Thái Dương đầu tư máy móc 40 tỷ đồng (khấu hao đều 20 năm), xin vay 60% (24 tỷ đồng). Doanh thu thuần dự kiến 9 tỷ/năm, chi phí sản xuất tiêu thụ (chưa khấu hao) 3 tỷ/năm, chi phí khấu hao 2 tỷ/năm, thuế TNDN 25%. Tài sản bảo đảm là nhà xưởng nguyên giá 130 tỷ, đã khấu hao 90 tỷ; ngân hàng chỉ cho vay tối đa 50% giá trị còn lại của TSĐB. Thời gian ân hạn 3 tháng. Nếu ngân hàng thu nợ theo tỷ lệ tham gia vốn của ngân hàng trong dự án (50%), thời hạn cho vay tối đa là:",
    "options": [
      {
        "id": "A",
        "text": "4 năm 3 tháng"
      },
      {
        "id": "B",
        "text": "6 năm 3 tháng"
      },
      {
        "id": "C",
        "text": "9 năm 10 tháng"
      },
      {
        "id": "D",
        "text": "8 năm 3 tháng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_74",
    "type": "multiple_choice",
    "content": "Câu 74: Công ty Thực phẩm Đông Hà có Vốn chủ sở hữu cuối năm N là 500 tỷ đồng, đã đầu tư tài sản dài hạn 180 tỷ đồng, phần còn lại dùng cho VLĐ. Năm N+1, Công ty dự kiến dùng 120 tỷ VCSH xây trụ sở và 190 tỷ duy trì VLĐ, số VCSH còn lại đem làm vốn đối ứng cho dự án đầu tư máy móc 20 tỷ đồng, phần thiếu xin vay NHTM (ngân hàng cho vay tối đa 70% phần thiếu hụt này). Số tiền NHTM cho vay dự án là:",
    "options": [
      {
        "id": "A",
        "text": "14 tỷ"
      },
      {
        "id": "B",
        "text": "15 tỷ"
      },
      {
        "id": "C",
        "text": "7 tỷ"
      },
      {
        "id": "D",
        "text": "10 tỷ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_75",
    "type": "multiple_choice",
    "content": "Câu 75: Một doanh nghiệp sản xuất có chu kỳ kinh doanh ổn định 3 tháng/vòng. Tổng chi phí sản xuất dự kiến cả năm là 120 tỷ đồng (trong đó khấu hao TSCĐ chiếm 12 tỷ đồng). Vốn lưu động ròng của doanh nghiệp tham gia vào kinh doanh là 10 tỷ đồng, nợ chiếm dụng từ nhà cung cấp bình quân là 5 tỷ đồng. Hạn mức tín dụng vốn lưu động NHTM nên cấp cho doanh nghiệp là bao nhiêu?",
    "options": [
      {
        "id": "A",
        "text": "27 tỷ"
      },
      {
        "id": "B",
        "text": "12 tỷ"
      },
      {
        "id": "C",
        "text": "15 tỷ"
      },
      {
        "id": "D",
        "text": "30 tỷ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_76",
    "type": "multiple_choice",
    "content": "Câu 76: Ngày 25/10/20N, NHTM A nhận chiết khấu một trái phiếu Kho bạc cho Công ty Bình Minh: Mệnh giá 1.000 triệu đồng, kỳ hạn 2 năm, lãi suất 10%/năm (lãi đơn trả 1 lần khi đáo hạn), ngày đáo hạn 24/12/20N (còn đúng 60 ngày). Lãi suất chiết khấu 1%/tháng (30 ngày). Số tiền Công ty Bình Minh nhận được khi chiết khấu là:",
    "options": [
      {
        "id": "A",
        "text": "1.078 triệu đồng"
      },
      {
        "id": "B",
        "text": "1.188 triệu đồng"
      },
      {
        "id": "C",
        "text": "980 triệu đồng"
      },
      {
        "id": "D",
        "text": "1.176 triệu đồng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_77",
    "type": "multiple_choice",
    "content": "Câu 77: Công ty Xây dựng số 3 trúng thầu công trình ngân sách trị giá 5 tỷ đồng, thi công từ 01/6 đến 01/11/20N (5 tháng). Lãi định mức xây lắp 10% giá trị hợp đồng; chi phí khấu hao máy móc có sẵn chiếm 40% tổng chi phí. Chủ đầu tư ứng trước 10% ngày 01/6, giữ lại 15% bảo hành 1 năm, phần còn lại thanh toán 2 lần bằng nhau vào 01/9 và 01/12 (sau bàn giao 1 tháng). Công ty xin vay 3,7 tỷ đồng trong 7 tháng. Mức cho vay hợp lý và thời hạn cho vay tối đa NHTM nên duyệt là:",
    "options": [
      {
        "id": "A",
        "text": "Cho vay 3,7 tỷ đồng, thời hạn 7 tháng"
      },
      {
        "id": "B",
        "text": "Cho vay 2,2 tỷ đồng, thời hạn 6 tháng"
      },
      {
        "id": "C",
        "text": "Cho vay 2,7 tỷ đồng, thời hạn 17 tháng"
      },
      {
        "id": "D",
        "text": "Cho vay 2,2 tỷ đồng, thời hạn 5 tháng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_78",
    "type": "multiple_choice",
    "content": "Câu 78: Công ty Thương mại Sao Mai có doanh thu thuần năm N là 190 tỷ đồng, Tài sản lưu động bình quân 32,5 tỷ đồng (được tài trợ bởi VCSH 10 tỷ, tín dụng thương mại 10 tỷ và vay ngắn hạn NH X 12,5 tỷ). Năm N+1, Công ty dự kiến doanh thu tăng 10%, vòng quay vốn lưu động giữ nguyên (tính làm tròn đến hàng đơn vị theo chuẩn thẩm định ngân hàng là 6 vòng/năm), VCSH và tín dụng thương mại không đổi. Nhu cầu vay vốn lưu động bổ sung tại NH X năm N+1 là:",
    "options": [
      {
        "id": "A",
        "text": "18 tỷ"
      },
      {
        "id": "B",
        "text": "15,75 tỷ"
      },
      {
        "id": "C",
        "text": "14,8 tỷ"
      },
      {
        "id": "D",
        "text": "12,5 tỷ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_79",
    "type": "multiple_choice",
    "content": "Câu 79: Công ty A có nhu cầu vốn lưu động kỳ tới là 75 tỷ đồng (tăng 5 tỷ so với hiện tại). Trên Bảng CĐKT hiện tại: Tài sản ngắn hạn 70 tỷ, Tài sản dài hạn 380 tỷ, Vốn chủ sở hữu 430 tỷ, Nợ ngắn hạn 20 tỷ, Nợ dài hạn 0. Kỳ tới Công ty phải trả bớt 5 tỷ nợ ngắn hạn và chi 2 tỷ mở rộng nhà xưởng. Tài sản bảo đảm là nhà xưởng hiện có nguyên giá 400 tỷ, khấu hao lũy kế 20 tỷ, ngân hàng định giá tối đa 30% giá trị còn lại. Hạn mức tín dụng NHTM cấp cho Công ty là:",
    "options": [
      {
        "id": "A",
        "text": "14 tỷ"
      },
      {
        "id": "B",
        "text": "12 tỷ"
      },
      {
        "id": "C",
        "text": "19 tỷ"
      },
      {
        "id": "D",
        "text": "5 tỷ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_80",
    "type": "multiple_choice",
    "content": "Câu 80: Công ty CP TM Thăng Long đầu tư dây chuyền thiết bị tổng vốn 10 tỷ đồng, NHTM cho vay 80% (8 tỷ đồng), vốn đối ứng 20%. Thời gian ân hạn 3 tháng. Máy móc khấu hao đều trong 20 năm; lợi nhuận trước thuế hàng năm 1 tỷ đồng, thuế suất TNDN 25%. Nếu ngân hàng thu nợ theo đúng tỷ lệ vốn tham gia dự án (80% nguồn thu của dự án), thời hạn thu nợ gốc và tổng thời hạn cho vay lần lượt là:",
    "options": [
      {
        "id": "A",
        "text": "8 năm và 8 năm 3 tháng"
      },
      {
        "id": "B",
        "text": "6 năm 5 tháng và 6 năm 8 tháng"
      },
      {
        "id": "C",
        "text": "10 năm và 10 năm 3 tháng"
      },
      {
        "id": "D",
        "text": "8 năm và 8 năm 3 tháng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_81",
    "type": "multiple_choice",
    "content": "Câu 81: Công ty CP Điện tử Hà Thành vay đầu tư dây chuyền trị giá 10 tỷ đồng, NHTM chỉ duyệt cho vay 70% (7 tỷ đồng), thời gian ân hạn 3 tháng. Máy móc khấu hao đều 20 năm, lợi nhuận trước thuế 1 tỷ/năm, thuế TNDN 25%. Thu nợ theo tỷ lệ cho vay 70%, trả gốc 3 tháng/kỳ. Giải ngân 1 lần 7 tỷ đồng ngày 25/12/năm X, lãi suất 12%/năm (năm tính 365 ngày, tháng tính lãi 30 ngày). Số tiền lãi phải thu vào ngày 25/12/năm X+1 (ngày thu nợ gốc kỳ 4) là:",
    "options": [
      {
        "id": "A",
        "text": "60,42 triệu đồng"
      },
      {
        "id": "B",
        "text": "62,58 triệu đồng"
      },
      {
        "id": "C",
        "text": "63,45 triệu đồng"
      },
      {
        "id": "D",
        "text": "64,73 triệu đồng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_82",
    "type": "multiple_choice",
    "content": "Câu 82: Công ty CP TM Nam Long đầu tư dự án dây chuyền may mặc 20 tỷ đồng, xin vay 50% (10 tỷ đồng), ân hạn 3 tháng. Máy móc khấu hao đều 20 năm, lợi nhuận sau thuế hàng năm 800 triệu đồng. Công ty dùng 100% nguồn thu của dự án để rút ngắn thời hạn trả nợ gốc (trả gốc 3 tháng/kỳ). Thời hạn cho vay và số tiền thu gốc mỗi kỳ là:",
    "options": [
      {
        "id": "A",
        "text": "5 năm 9 tháng và 454,55 triệu đồng"
      },
      {
        "id": "B",
        "text": "11 năm 3 tháng và 227,27 triệu đồng"
      },
      {
        "id": "C",
        "text": "5 năm 6 tháng và 476,19 triệu đồng"
      },
      {
        "id": "D",
        "text": "6 năm 3 tháng và 416,67 triệu đồng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_83",
    "type": "multiple_choice",
    "content": "Câu 83: Công ty CP Chế biến nông sản Hải Ninh đầu tư dự án tổng vốn 50 tỷ đồng (thuê đất 3 tỷ, mua nhà xưởng 7 tỷ, mua máy móc 40 tỷ). Công ty tự lo 10 tỷ thuê đất và mua xưởng, xin vay toàn bộ 40 tỷ mua máy móc. Máy móc khấu hao đều 10 năm, lợi nhuận sau thuế hàng năm 1.000 triệu đồng. Ngân hàng chấp nhận cho vay 40 tỷ, ân hạn 4 tháng, thu 100% nguồn thu dự án để trả nợ gốc, thu gốc 2 tháng/kỳ. Tổng thời hạn cho vay và số tiền gốc thu mỗi kỳ là:",
    "options": [
      {
        "id": "A",
        "text": "96 tháng và 833,33 triệu đồng"
      },
      {
        "id": "B",
        "text": "100 tháng và 833,33 triệu đồng"
      },
      {
        "id": "C",
        "text": "124 tháng và 666,67 triệu đồng"
      },
      {
        "id": "D",
        "text": "100 tháng và 1.250 triệu đồng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_84",
    "type": "multiple_choice",
    "content": "Câu 84: Công ty nông sản xuất khẩu đầu tư dự án 50 tỷ đồng (tự bố trí 5 tỷ VLĐ, xin vay 45 tỷ mua thiết bị). Dự án có 4 tháng ân hạn; khi đi vào hoạt động tạo ra LNST 2,5 tỷ/năm và khấu hao 2 tỷ/năm (dùng 100% trả nợ gốc), thu gốc 3 tháng/kỳ. Tài sản bảo đảm là bất động sản trị giá 320 tỷ (tỷ lệ cho vay tối đa 30%). Số kỳ thu nợ gốc là:",
    "options": [
      {
        "id": "A",
        "text": "41 kỳ"
      },
      {
        "id": "B",
        "text": "44 kỳ"
      },
      {
        "id": "C",
        "text": "40 kỳ"
      },
      {
        "id": "D",
        "text": "45 kỳ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_85",
    "type": "multiple_choice",
    "content": "Câu 85: Công ty Thương mại Lan Minh đầu tư chuỗi cửa hàng 40 tỷ đồng, tự bỏ vốn đối ứng 10 tỷ, vay NHTM 30 tỷ. Dự án không có thời gian ân hạn, giải ngân 2 đợt: Đợt 1 ngày 25/03/năm N giải ngân 15 tỷ; Đợt 2 ngày 25/06/năm N giải ngân 15 tỷ. Dự án tạo ra LNST 2 tỷ/năm và khấu hao 3 tỷ/năm (dùng 100% trả nợ gốc), thu nợ gốc đều nhau 3 tháng/kỳ vào ngày 25. Số tiền thu nợ gốc mỗi kỳ là:",
    "options": [
      {
        "id": "A",
        "text": "625 triệu đồng"
      },
      {
        "id": "B",
        "text": "825 triệu đồng"
      },
      {
        "id": "C",
        "text": "1.000 triệu đồng"
      },
      {
        "id": "D",
        "text": "1.250 triệu đồng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_86",
    "type": "multiple_choice",
    "content": "Câu 86: Công ty Thương mại Lan Minh đầu tư chuỗi cửa hàng 40 tỷ đồng, tự bỏ vốn đối ứng 10 tỷ, vay NHTM 30 tỷ. Dự án không có thời gian ân hạn, giải ngân 2 đợt: Đợt 1 ngày 25/03/năm N giải ngân 15 tỷ; Đợt 2 ngày 25/06/năm N giải ngân 15 tỷ. Dự án tạo ra LNST 2 tỷ/năm và khấu hao 3 tỷ/năm (dùng 100% trả nợ gốc), thu nợ gốc đều nhau 3 tháng/kỳ vào ngày 25. Ngày thu nợ gốc kỳ 1 là:",
    "options": [
      {
        "id": "A",
        "text": "25/03/N"
      },
      {
        "id": "B",
        "text": "25/06/N"
      },
      {
        "id": "C",
        "text": "25/09/N"
      },
      {
        "id": "D",
        "text": "25/12/N"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_87",
    "type": "multiple_choice",
    "content": "Câu 87: Công ty Chế biến thực phẩm đầu tư dự án 80 tỷ đồng (75 tỷ máy móc, 5 tỷ chi phí khác). NHTM cho vay 70% tổng vốn đầu tư, ân hạn 3 tháng, thu gốc 3 tháng/kỳ, yêu cầu dành 100% nguồn thu dự án (LNST 3,7 tỷ/năm và khấu hao 7,5 tỷ/năm) để trả nợ. Giải ngân 1 lần ngày 25/05/năm N. Ngày thu nợ gốc kỳ 1 và số tiền thu gốc kỳ 1 lần lượt là:",
    "options": [
      {
        "id": "A",
        "text": "25/08/N; 2.800 triệu đồng"
      },
      {
        "id": "B",
        "text": "25/11/N; 2.800 triệu đồng"
      },
      {
        "id": "C",
        "text": "25/08/N; 3.000 triệu đồng"
      },
      {
        "id": "D",
        "text": "25/09/N; 2.667 triệu đồng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_88",
    "type": "multiple_choice",
    "content": "Câu 88: Một doanh nghiệp đầu tư dự án đổi mới công nghệ 25 tỷ đồng (20 tỷ máy móc khấu hao đều 10 năm, 5 tỷ chi phí khác). NHTM cho vay 60% tổng vốn đầu tư, ân hạn 3 tháng, thu gốc 2 tháng/kỳ. Dự án tạo ra LNST 1 tỷ/năm (dùng 100% nguồn thu dự án trả nợ). Tài sản bảo đảm là trái phiếu Chính phủ mệnh giá 20 tỷ (tỷ lệ bảo đảm 85%). Tổng thời hạn cho vay là:",
    "options": [
      {
        "id": "A",
        "text": "5 năm"
      },
      {
        "id": "B",
        "text": "5 năm 3 tháng"
      },
      {
        "id": "C",
        "text": "6 năm 3 tháng"
      },
      {
        "id": "D",
        "text": "6 năm"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_89",
    "type": "multiple_choice",
    "content": "Câu 89: Công ty X có 2 khoản vay tại NHTM A: Khoản vay ngắn hạn 5 tỷ đồng đang ở Nhóm 1 (chưa quá hạn), và Khoản vay trung hạn 10 tỷ đồng đã quá hạn trả nợ gốc 95 ngày (thuộc Nhóm 3). Theo nguyên tắc phân loại nợ của NHNN, toàn bộ dư nợ 15 tỷ đồng của Công ty X tại NHTM A sẽ được phân loại như thế nào?",
    "options": [
      {
        "id": "A",
        "text": "Giữ nguyên 5 tỷ ở Nhóm 1 và 10 tỷ ở Nhóm 3."
      },
      {
        "id": "B",
        "text": "Tính bình quân gia quyền để xếp toàn bộ 15 tỷ đồng vào Nhóm 2."
      },
      {
        "id": "C",
        "text": "Phân loại toàn bộ 15 tỷ đồng dư nợ của Công ty X vào Nhóm 3 (nhóm có mức độ rủi ro cao nhất trong các khoản nợ của khách hàng đó)."
      },
      {
        "id": "D",
        "text": "Chuyển toàn bộ 15 tỷ đồng sang Nhóm 5 để xử lý tài sản bảo đảm."
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_90",
    "type": "multiple_choice",
    "content": "Câu 90: Khoản vay trung hạn của Công ty B còn dư nợ 20 tỷ đồng, chưa đến hạn trả nợ, doanh nghiệp vẫn trả lãi đầy đủ. Tuy nhiên, qua định kỳ định giá lại, giá trị bất động sản thế chấp giảm từ 30 tỷ xuống còn 16 tỷ đồng do quy hoạch thay đổi. NHTM cần áp dụng biện pháp quản trị rủi ro nào?",
    "options": [
      {
        "id": "A",
        "text": "Yêu cầu doanh nghiệp bổ sung thêm tài sản bảo đảm khác để đảm bảo tỷ lệ an toàn theo hợp đồng tín dụng, hoặc yêu cầu doanh nghiệp trả bớt một phần nợ gốc tương ứng."
      },
      {
        "id": "B",
        "text": "Chuyển ngay khoản vay 20 tỷ đồng sang nợ nhóm 3 (nợ dưới tiêu chuẩn)."
      },
      {
        "id": "C",
        "text": "Tự ý phát mại ngay bất động sản để thu hồi 16 tỷ đồng."
      },
      {
        "id": "D",
        "text": "Tăng lãi suất cho vay lên 150% lãi suất trong hạn."
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_91",
    "type": "multiple_choice",
    "content": "Câu 91: Công ty A xin vay vốn dự án 30 tỷ đồng để mua dây chuyền máy móc. Ngân hàng giải ngân một lần toàn bộ 30 tỷ đồng vào ngày 25/04/202N. Thời gian ân hạn là 6 tháng. Hợp đồng quy định thu nợ gốc 3 tháng/kỳ vào ngày 25, kỳ trả nợ gốc đầu tiên thực hiện ngay sau khi hết thời gian ân hạn. Hỏi ngày thu nợ gốc kỳ 1 và kỳ 2 lần lượt là ngày nào?",
    "options": [
      {
        "id": "A",
        "text": "Kỳ 1: 25/07/202N; Kỳ 2: 25/10/202N."
      },
      {
        "id": "B",
        "text": "Kỳ 1: 25/10/202N; Kỳ 2: 25/01/202N+1."
      },
      {
        "id": "C",
        "text": "Kỳ 1: 25/01/202N+1; Kỳ 2: 25/04/202N+1."
      },
      {
        "id": "D",
        "text": "Kỳ 1: 25/11/202N; Kỳ 2: 25/02/202N+1."
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_92",
    "type": "multiple_choice",
    "content": "Câu 92: Công ty B có số liệu hiện tại (tỷ đồng): VCSH 630, vay dài hạn 30, nợ ngắn hạn 190; Tài sản dài hạn ròng 400 (TSCĐ 350, liên doanh 20, XDCB dở dang 30), vốn lưu động hiện dùng 450. Kế hoạch 6 tháng tới: Đầu tư tiếp XDCB dở dang 15 tỷ; trả bớt nợ ngắn hạn 20 tỷ; nhu cầu VLĐ tăng 4% so với hiện dùng. Hạn mức tín dụng NHTM có thể cấp là:",
    "options": [
      {
        "id": "A",
        "text": "18 tỷ"
      },
      {
        "id": "B",
        "text": "33 tỷ"
      },
      {
        "id": "C",
        "text": "48 tỷ"
      },
      {
        "id": "D",
        "text": "53 tỷ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_93",
    "type": "multiple_choice",
    "content": "Câu 93: Một công ty thương mại có số liệu hiện tại (tỷ đồng): VCSH 650, nợ ngắn hạn 50, nợ dài hạn 0; TSCĐ nguyên giá 450 (khấu hao lũy kế 150), đầu tư trái phiếu Chính phủ còn hạn dưới 1 năm mệnh giá 20, còn lại là VLĐ (380 tỷ). Kỳ tới: Nhu cầu VLĐ tăng 5%; mua thêm ô tô 10 tỷ; trả bớt nợ ngắn hạn 5 tỷ. Tài sản bảo đảm là lô trái phiếu Chính phủ được ngân hàng định giá tối đa 18 tỷ đồng và yêu cầu giá trị TSĐB phải gấp 1,5 lần hạn mức tín dụng. Hạn mức tín dụng tối đa được cấp (nếu không bổ sung TSĐB) là bao nhiêu và thiếu bao nhiêu so với nhu cầu vay?",
    "options": [
      {
        "id": "A",
        "text": "Cấp 34 tỷ đồng, không thiếu."
      },
      {
        "id": "B",
        "text": "Cấp 18 tỷ đồng, thiếu 16 tỷ đồng."
      },
      {
        "id": "C",
        "text": "Cấp 12 tỷ đồng, thiếu 22 tỷ đồng"
      },
      {
        "id": "D",
        "text": "Cấp 27 tỷ đồng, thiếu 7 tỷ đồng."
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_94",
    "type": "multiple_choice",
    "content": "Câu 94: Công ty đồ gỗ dân dụng có số liệu hiện tại (tỷ đồng): Tài sản ngắn hạn 70; Tài sản dài hạn 80 (TSCĐ nguyên giá 82, khấu hao lũy kế 5, góp vốn 3); Vốn chủ sở hữu 105; Nợ ngắn hạn 45. Kỳ tới: Nhu cầu VLĐ cần có là 80 tỷ; đầu tư thêm máy móc 12 tỷ; trả bớt nợ ngắn hạn 5 tỷ. Ngân hàng chỉ cho vay tối đa bằng 30% giá trị còn lại của TSCĐ hiện có. Hạn mức tín dụng tối đa ngân hàng phê duyệt là:",
    "options": [
      {
        "id": "A",
        "text": "27 tỷ"
      },
      {
        "id": "B",
        "text": "23,1 tỷ"
      },
      {
        "id": "C",
        "text": "24,6 tỷ"
      },
      {
        "id": "D",
        "text": "17,0 tỷ"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_95",
    "type": "multiple_choice",
    "content": "Câu 95: Công ty Giày da Hương Giang có số liệu 31/12/N (triệu đồng): Tài sản ngắn hạn 30.000; Tài sản dài hạn 50.800; Nợ ngắn hạn 25.000; Nợ dài hạn 7.000; Vốn chủ sở hữu 48.000 (lưu ý: tổng nguồn vốn 80.000, tổng tài sản 80.800 theo số liệu đề bài). Kế hoạch quý I/N+1: Nhu cầu VLĐ tăng thêm 5.000; trả nợ dài hạn cũ 2.000; mua ô tô 2.500; nợ ngắn hạn chiếm dụng tạm thời kỳ tới chỉ đạt 7.000; VCSH đã đầu tư dài hạn hết. Hạn mức tín dụng quý I/N+1 là:",
    "options": [
      {
        "id": "A",
        "text": "23.000 triệu đồng"
      },
      {
        "id": "B",
        "text": "7.500 triệu đồng"
      },
      {
        "id": "C",
        "text": "28.000 triệu đồng"
      },
      {
        "id": "D",
        "text": "25.500 triệu đồng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_96",
    "type": "multiple_choice",
    "content": "Câu 96: Công ty Cao su Đồng Nai đầu tư dự án mở rộng sản xuất: Chi phí xây lắp 2.500 triệu, chi phí XDCB khác 800 triệu, chi phí mua sắm và lắp đặt thiết bị 3.210 triệu. Vốn tự có tham gia 30% tổng mức đầu tư, nguồn vốn khác tham gia dự án 280 triệu, phần còn lại xin vay NHTM. Lợi nhuận sau thuế toàn công ty sau khi có dự án là 2.250 triệu/năm (tăng 25% so với trước khi đầu tư), dùng 100% lợi nhuận tăng thêm trả nợ; tỷ lệ khấu hao TSCĐ 20%/năm (tính trên phần vốn vay); nguồn vốn khác dùng trả nợ 85,1 triệu/năm. Thời gian thi công từ 01/5 đến 01/11/20N (6 tháng ân hạn). Số tiền cho vay là:",
    "options": [
      {
        "id": "A",
        "text": "4.379 triệu đồng"
      },
      {
        "id": "B",
        "text": "4.557 triệu đồng"
      },
      {
        "id": "C",
        "text": "4.359 triệu đồng"
      },
      {
        "id": "D",
        "text": "4.277 triệu đồng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_97",
    "type": "multiple_choice",
    "content": "Câu 97: Công ty CP A xin cấp HMTD quý IV mức 3.000 triệu đồng. Số liệu thẩm định quý IV: Giá trị vật tư hàng hóa mua vào 12.910 triệu, chi phí sản xuất khác 9.875 triệu, TSLĐ bình quân 6.150 triệu, doanh thu thuần 21.525 triệu, VLĐ tự có và huy động khác 3.660 triệu, giá trị TSĐB 4.150 triệu (cho vay tối đa 70%), dư nợ VLĐ đầu quý IV là 700 triệu. Hạn mức tín dụng quý IV được duyệt và số tiền tối đa doanh nghiệp được rút vốn thêm đầu quý IV lần lượt là:",
    "options": [
      {
        "id": "A",
        "text": "HMTD: 2.905 triệu; Rút thêm tối đa: 2.205 triệu."
      },
      {
        "id": "B",
        "text": "HMTD: 2.850 triệu; Rút thêm tối đa: 2.850 triệu."
      },
      {
        "id": "C",
        "text": "HMTD: 2.850 triệu; Rút thêm tối đa: 2.150 triệu."
      },
      {
        "id": "D",
        "text": "HMTD: 3.000 triệu; Rút thêm tối đa: 2.300 triệu."
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_98",
    "type": "multiple_choice",
    "content": "Câu 98: Công ty Cao su Đồng Nai đầu tư dự án mở rộng sản xuất: Chi phí xây lắp 2.500 triệu, chi phí XDCB khác 800 triệu, chi phí mua sắm và lắp đặt thiết bị 3.210 triệu. Vốn tự có tham gia 30% tổng mức đầu tư, nguồn vốn khác tham gia dự án 280 triệu, phần còn lại xin vay NHTM. Lợi nhuận sau thuế toàn công ty sau khi có dự án là 2.250 triệu/năm (tăng 25% so với trước khi đầu tư), dùng 100% lợi nhuận tăng thêm trả nợ; tỷ lệ khấu hao TSCĐ 20%/năm (tính trên phần vốn vay); nguồn vốn khác dùng trả nợ 85,1 triệu/năm. Thời gian thi công từ 01/5 đến 01/11/20N (6 tháng ân hạn). Thời hạn thu nợ gốc xấp xỉ là:",
    "options": [
      {
        "id": "A",
        "text": "3,08 năm"
      },
      {
        "id": "B",
        "text": "3,28 năm"
      },
      {
        "id": "C",
        "text": "2,33 năm"
      },
      {
        "id": "D",
        "text": "3,15 năm"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_99",
    "type": "multiple_choice",
    "content": "Câu 99: Một NHTM đang quản lý danh mục tín dụng của Công ty CP Thành Đạt cuối quý IV/202N gồm 3 khoản vay:\n1. Khoản vay ngắn hạn theo HMTD: Dư nợ 20 tỷ đồng, trong hạn (Nhóm 1), có TSĐB là tiền gửi tiết kiệm trị giá 10 tỷ đồng.\n2. Khoản vay trung hạn dự án A: Dư nợ 30 tỷ đồng, quá hạn gốc 45 ngày (Nhóm 2), có TSĐB là bất động sản định giá 25 tỷ đồng (tỷ lệ khấu trừ tối đa theo quy định của NHNN đối với BĐS là 50%).\n3. Khoản vay dài hạn dự án B: Dư nợ 50 tỷ đồng, quá hạn gốc 120 ngày (Nhóm 3), có TSĐB là trái phiếu Chính phủ trị giá 20 tỷ đồng (tỷ lệ khấu trừ tối đa 95%).\nÁp dụng nguyên tắc phân loại nợ theo khách hàng và tỷ lệ trích lập dự phòng rủi ro của NHNN (DPRR chung 0,75% cho Nhóm 1–4; DPRR cụ thể Nhóm 3 là 20%), tổng số tiền dự phòng rủi ro cụ thể NHTM phải trích lập cho toàn bộ danh mục nợ của Công ty Thành Đạt là bao nhiêu?",
    "options": [
      {
        "id": "A",
        "text": "14,50 tỷ đồng"
      },
      {
        "id": "B",
        "text": "13,70 tỷ đồng"
      },
      {
        "id": "C",
        "text": "14,75 tỷ đồng"
      },
      {
        "id": "D",
        "text": "19,25 tỷ đồng"
      }
    ],
    "correctOptionId": null
  },
  {
    "id": "tdnh_q_100",
    "type": "multiple_choice",
    "content": "Câu 100: Một NHTM đang quản lý danh mục tín dụng của Công ty CP Thành Đạt cuối quý IV/202N gồm 3 khoản vay:\n1. Khoản vay ngắn hạn theo HMTD: Dư nợ 20 tỷ đồng, trong hạn (Nhóm 1), có TSĐB là tiền gửi tiết kiệm trị giá 10 tỷ đồng.\n2. Khoản vay trung hạn dự án A: Dư nợ 30 tỷ đồng, quá hạn gốc 45 ngày (Nhóm 2), có TSĐB là bất động sản định giá 25 tỷ đồng (tỷ lệ khấu trừ tối đa theo quy định của NHNN đối với BĐS là 50%).\n3. Khoản vay dài hạn dự án B: Dư nợ 50 tỷ đồng, quá hạn gốc 120 ngày (Nhóm 3), có TSĐB là trái phiếu Chính phủ trị giá 20 tỷ đồng (tỷ lệ khấu trừ tối đa 95%).\nÁp dụng nguyên tắc phân loại nợ theo khách hàng và tỷ lệ trích lập dự phòng rủi ro của NHNN (DPRR chung 0,75% cho Nhóm 1–4; DPRR cụ thể Nhóm 3 là 20%), tổng số tiền dự phòng rủi ro chung NHTM phải trích lập cho toàn bộ danh mục nợ của Công ty Thành Đạt là bao nhiêu?",
    "options": [
      {
        "id": "A",
        "text": "0,75 tỷ đồng"
      },
      {
        "id": "B",
        "text": "0,60 tỷ đồng"
      },
      {
        "id": "C",
        "text": "0,85 tỷ đồng"
      },
      {
        "id": "D",
        "text": "0,65 tỷ đồng"
      }
    ],
    "correctOptionId": null
  }
],
        createdAt: 1796240000000,
        updatedAt: 1796240000000,
      },
    ],
  },
];
