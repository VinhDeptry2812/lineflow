export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Chưa nhập" | "Yếu" | "Trung bình" | "Tốt" | "Mạnh";
  hint: string;
}

// Đánh giá độ mạnh mật khẩu thành 4 cấp độ trực quan phục vụ form đăng ký
export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  if (!password) {
    return {
      score: 0,
      label: "Chưa nhập",
      hint: "Tối thiểu 6 ký tự, nên kết hợp chữ hoa, số và ký tự đặc biệt.",
    };
  }

  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);
  const length = password.length;

  const varietyCount = [hasLower, hasUpper, hasNumber, hasSymbol].filter(Boolean).length;

  if (length < 6 || varietyCount <= 1) {
    return {
      score: 1,
      label: "Yếu",
      hint: "Hãy dùng ít nhất 6 ký tự và kết hợp thêm chữ hoa hoặc chữ số.",
    };
  }

  if (length >= 10 && varietyCount >= 4) {
    return {
      score: 4,
      label: "Mạnh",
      hint: "Mật khẩu rất an toàn cho tài khoản của bạn.",
    };
  }

  if (length >= 8 && varietyCount >= 3) {
    return {
      score: 3,
      label: "Tốt",
      hint: "Thêm ký tự đặc biệt (ví dụ @, #, !) và đủ 10 ký tự để đạt mức Mạnh.",
    };
  }

  return {
    score: 2,
    label: "Trung bình",
    hint: "Nên dùng ít nhất 8 ký tự có chữ hoa, chữ thường và số.",
  };
}
