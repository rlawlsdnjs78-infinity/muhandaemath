/**
 * 허니팟(함정 입력칸)
 * 사람 눈에는 보이지 않고 키보드(Tab)로도 이동하지 않는 칸이에요.
 * 글쓰기 프로그램(봇)은 보통 모든 칸을 채우기 때문에, 이 칸이 채워져 오면 서버가 저장하지 않아요.
 */
export function Honeypot({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
      <label>
        홈페이지 주소 (비워 두세요)
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
    </div>
  );
}
