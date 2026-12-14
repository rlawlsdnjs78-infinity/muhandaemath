/**
 * 회원 상태 (브라우저에 보내도 되는 정보만 담아요. 계정 id·이메일은 보내지 않아요)
 * - guest: 로그인하지 않음 (지금처럼 닉네임만으로 이용)
 * - pending: 구글로 로그인했지만 아직 닉네임을 정하지 않음 (회원가입 마무리 전)
 * - member: 회원 (닉네임이 자동으로 쓰이고, 글·기록이 계정에 연결돼요)
 */
export type MemberView =
  | { status: "guest" }
  | { status: "pending" }
  | { status: "member"; nickname: string };
