"""Synthetic Vietnamese training data for the PII tagger. Markup: [TYPE|value] marks a sensitive span."""

import random
import re
import unicodedata

LABELS = ["NAME", "ADDRESS", "ORDER_ID", "BANK_ACCOUNT"]
MARK = re.compile(r"\[(NAME|ADDRESS|ORDER_ID|BANK_ACCOUNT)\|([^\]]+)\]", re.IGNORECASE)


def parse(line: str) -> tuple[str, list[tuple[int, int, str]]]:
    """"gửi [NAME|Mai]" -> ("gửi Mai", [(4, 7, "NAME")])."""
    line = unicodedata.normalize("NFC", line)
    text, spans, at = "", [], 0
    for m in MARK.finditer(line):
        text += line[at : m.start()]
        spans.append((len(text), len(text) + len(m[2]), m[1].upper()))
        text += m[2]
        at = m.end()
    return text + line[at:], spans


def strip_accents(s: str) -> str:
    s = unicodedata.normalize("NFD", s.replace("đ", "d").replace("Đ", "D"))
    return "".join(c for c in s if not unicodedata.combining(c))


HO = "Nguyễn Trần Lê Phạm Hoàng Huỳnh Phan Vũ Võ Đặng Bùi Đỗ Hồ Ngô Dương Lý Đinh Trịnh Mai Lâm".split()
DEM = "Văn Thị Đức Minh Ngọc Thanh Quốc Gia Hữu Thu Kim Xuân Bảo Anh Phương Hoài Khánh".split()
TEN = "An Bình Chi Dũng Giang Hà Hải Hằng Hiếu Hoa Hùng Hương Khoa Lan Linh Long Mai Nam Nga Ngân Nhung Phúc Quân Quang Sơn Tâm Thảo Thắng Trang Trung Tuấn Tùng Vy Yến Đạt Khôi My Tú".split()
NICK = "Bi Bo Tí Tèo Na Sóc Bông Mít Xoài Cún".split()
CALL = ["anh", "chị", "em", "bé", "cô", "chú", "bác", "ông", "bà", "bạn"]

STREET = ["Lê Lợi", "Nguyễn Huệ", "Trần Hưng Đạo", "Hai Bà Trưng", "Võ Văn Ngân", "Điện Biên Phủ", "Lý Thường Kiệt", "Phạm Văn Đồng", "Cách Mạng Tháng Tám", "Nguyễn Trãi", "Quang Trung", "Hoàng Diệu"]
WARD = ["Bến Nghé", "Linh Chiểu", "Tân Định", "Hiệp Phú", "Dịch Vọng", "Hải Châu", "Bình Thọ", "An Khánh", "Phường 5", "Phường 12"]
DISTRICT = ["Quận 1", "Quận 7", "Thủ Đức", "Bình Thạnh", "Gò Vấp", "Cầu Giấy", "Đống Đa", "Ninh Kiều", "huyện Củ Chi", "Biên Hòa"]
CITY = ["TP.HCM", "Hà Nội", "Đà Nẵng", "Cần Thơ", "Bình Dương", "Đồng Nai", "Hải Phòng", "Huế"]
BANK = ["Vietcombank", "VCB", "Techcombank", "MB", "MB Bank", "ACB", "BIDV", "Vietinbank", "TPBank", "Sacombank", "Agribank", "VPBank", "VIB"]
# lenders, debt kinds and amounts follow the FinSight app; none of them is sensitive
LENDER = ["Home Credit", "HD Saison", "FE Credit", "VIB", "Vietcombank", "MoMo", "SPayLater", "Kredivo", "Mcredit", "người thân"]
DEBT = ["trả góp xe máy", "trả góp điện thoại", "vay tiền mặt", "thẻ tín dụng Visa", "thẻ tín dụng Online Plus", "vay mua nhà", "vay đóng học phí", "ví trả sau"]


def person() -> str:
    r = random.random()
    if r < 0.45:
        return f"{random.choice(HO)} {random.choice(DEM)} {random.choice(TEN)}"
    if r < 0.65:
        return f"{random.choice(DEM)} {random.choice(TEN)}"
    if r < 0.92:
        return random.choice(TEN)
    return random.choice(NICK)


def address() -> str:
    number = random.choice([str(random.randint(1, 999)), f"{random.randint(1, 500)}/{random.randint(1, 40)}", f"{random.randint(1, 200)}A"])
    parts = [random.choice(["", "số ", "nhà số "]) + f"{number} {random.choice(['', 'đường ', 'phố '])}{random.choice(STREET)}"]
    if random.random() < 0.2:
        parts = [f"hẻm {random.randint(1, 500)} {random.choice(STREET)}"]
    if random.random() < 0.15:
        parts = [f"chung cư {random.choice(TEN)} {random.choice(['A', 'B', 'C'])}, căn {random.randint(1, 30)}.{random.randint(1, 20):02d}"]
    ward = random.choice(WARD)
    if random.random() < 0.7:
        parts.append(ward if ward.startswith("Phường") else random.choice(["phường ", "P. ", ""]) + ward)
    if random.random() < 0.7:
        parts.append(random.choice(DISTRICT))
    if random.random() < 0.5:
        parts.append(random.choice(CITY))
    return ", ".join(parts)


def order_id() -> str:
    letters = "".join(random.choice("ABCDEFGHJKLMNPQRSTUVXYZ") for _ in range(random.randint(2, 4)))
    digits = "".join(random.choice("0123456789") for _ in range(random.randint(4, 10)))
    return random.choice([f"{letters}{digits}", f"{letters}-{digits}", f"#{digits}", f"{letters}{digits}VN", f"{digits}{letters}", f"{letters}-{digits[:4]}-{digits[4:] or '01'}"])


def account() -> str:
    d = "".join(random.choice("0123456789") for _ in range(random.randint(8, 16)))
    return d if random.random() < 0.8 else " ".join(d[i : i + 4] for i in range(0, len(d), 4))


# {n}/{m}: names, {a}: address, {o}: contract or transaction code, {b}: account, {call}: form of address
# {bank}, {lender}, {debt}, {money}, {rate}, {term}, {day}: finance context that must NOT be masked
TEMPLATES = [
    "Chuyển khoản vào STK {b} {bank} tên {n} nhé",
    "Số tài khoản của {call} là {b}, ngân hàng {bank}",
    "stk {b} {bank} {n}",
    "Tài khoản thụ hưởng: {b} tại {bank}, chủ tài khoản {n}",
    "{lender} trừ tự động từ tài khoản {b} ngày {day} hằng tháng",
    "Mình là {n}, lương {money}, đang nợ {debt} {money}",
    "Khách hàng {n} còn dư nợ {money} tại {lender}, lãi {rate}%/năm",
    "{call} {n} đang {debt} ở {lender}, mỗi tháng trả {money}",
    "Hợp đồng {o} của {call} {n} đến hạn ngày {day}",
    "Mã hợp đồng {o}, người vay {n}, địa chỉ {a}",
    "Tra giúp mình hợp đồng {o} bên {lender}",
    "Giao dịch {o} chuyển {money} cho {n} bị lỗi",
    "Mã giao dịch {o}, số tiền {money}",
    "Sao kê thẻ của {n} gửi về {a} giúp em",
    "Họ tên: {n}\nĐịa chỉ: {a}\nSố hợp đồng: {o}\nThu nhập: {money}",
    "Tên khoản nợ: {debt}. Bên cho vay: {lender}. Người bảo lãnh: {n}",
    "Mượn {call} {n} {money} đóng học phí",
    "{n} mượn mình {money} chưa trả, nhắc giúp",
    "Người tham chiếu khi vay: {call} {n} và {call} {m}",
    "Em tên {n}, ở {a}, muốn tư vấn trả nợ {debt}",
    "Kính gửi {call} {n}, khoản {debt} của {call} quá hạn {term} ngày.",
    "Trả hộ {call} {n} kỳ này vào số {b} {bank}",
    "{n}\n{b}\n{bank}",
    "em tên {n}",
]
# sentences with nothing to mask: money, rates, dates and lenders that the model must leave alone
NEGATIVES = [
    "Lương mình {money}, trả nợ bao nhiêu là an toàn?",
    "Dư nợ {debt} còn {money}, lãi {rate}%/năm, kỳ hạn {term} tháng",
    "Mỗi tháng trả {money} vào ngày {day} được không?",
    "Vay {money} ở {lender} trong {term} tháng thì lãi thật bao nhiêu",
    "Lãi phẳng {rate}% khác gì lãi dư nợ giảm dần?",
    "Nên trả {debt} trước hay {debt} trước {call}?",
    "Trả thêm {money} mỗi tháng thì bao giờ hết nợ",
    "Ngày mai là hạn đóng tiền {debt} rồi",
    "Phí trả chậm của {lender} là {money}",
    "Thu nhập {money}, chi tiêu {money}, còn dư {money}",
    "Ngân hàng {bank} đang bảo trì",
    "Hạn mức thẻ {money}, đã dùng {rate}%",
    "Số điện thoại tổng đài là 1900 {num}",
    "Tổng cộng {num}.000đ, đã gồm phí",
    "Bạn cần hỗ trợ gì thêm không ạ?",
    "Đầu tư {money} vào đâu thay vì trả nợ {debt}?",
]


def money() -> str:
    n = random.choice([1, 2, 3, 5, 10, 12, 14, 20, 25, 40, 50, 200]) * 1_000_000
    short = n // 1_000_000
    return random.choice([f"{n}", f"{n:,}đ".replace(",", "."), f"{n:,} VND".replace(",", "."), f"{short} triệu", f"{short}tr", f"{short} củ", f"{short},5 triệu"])


FILLER = ["", "", "", "Dạ, ", "Ad ơi, ", "Hi ad, ", "Lưu ý: ", "Note: "]


def sample() -> str:
    """One marked-up sentence, sometimes without accents or capitals, as people type in chat."""
    template = random.choice(NEGATIVES if random.random() < 0.3 else TEMPLATES)
    line = re.sub(
        r"\{(\w+)\}",
        lambda m: {
            "n": lambda: f"[NAME|{person()}]",
            "m": lambda: f"[NAME|{person()}]",
            "a": lambda: f"[ADDRESS|{address()}]",
            "o": lambda: f"[ORDER_ID|{order_id()}]",
            "b": lambda: f"[BANK_ACCOUNT|{account()}]",
            "call": lambda: random.choice(CALL),
            "bank": lambda: random.choice(BANK),
            "num": lambda: str(random.randint(2, 999)),
            "lender": lambda: random.choice(LENDER),
            "debt": lambda: random.choice(DEBT),
            "money": money,
            "rate": lambda: str(random.choice([0, 1, 14, 18, 28, 30, 36, 45])),
            "term": lambda: str(random.choice([3, 6, 12, 24, 36, 60])),
            "day": lambda: str(random.randint(1, 28)),
        }[m[1]](),
        template,
    )
    line = random.choice(FILLER) + line
    r = random.random()
    if r < 0.2:
        line = strip_accents(line)
    if 0.1 < r < 0.35:
        line = line.lower()  # parse() reads the tags case-insensitively
    return line


if __name__ == "__main__":
    assert parse("gửi [name|Mai] đi") == ("gửi Mai đi", [(4, 7, "NAME")])
    for _ in range(2000):
        text, spans = parse(sample())
        assert "[" not in text and "{" not in text, text
        assert all(text[s:e].strip() for s, e, _ in spans), text
    print("ok")
    for _ in range(8):
        print(sample())
