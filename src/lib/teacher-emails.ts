/**
 * 선생님 계정 목록 읽기
 * 환경변수 TEACHER_EMAILS 에 선생님의 구글 이메일을 쉼표로 구분해 넣어요. (예: a@gmail.com, b@gmail.com)
 * 대소문자와 앞뒤 공백은 무시해요. 이메일 모양이 아닌 값은 버려요.
 */
export function parseTeacherEmails(value: string | undefined): Set<string> {
  const emails = new Set<string>();
  for (const part of (value ?? "").split(",")) {
    const email = part.trim().toLowerCase();
    if (/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(email)) emails.add(email);
  }
  return emails;
}

/** 이 이메일이 선생님 목록에 있는지 */
export function isTeacherEmail(email: string | null | undefined, teachers: Set<string>): boolean {
  return typeof email === "string" && email !== "" && teachers.has(email.trim().toLowerCase());
}
