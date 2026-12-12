import "server-only";

import { RATE_LIMIT_QUOTAS, RATE_LIMIT_SECONDS } from "@/lib/limits";
import { getAdminClient } from "@/lib/supabase/admin-client";

export type WriteAction = keyof typeof RATE_LIMIT_SECONDS;

/**
 * 도배 방지: 같은 사용자(IP 해시)가 정해진 시간 안에 다시 저장하려 하면 거부해요.
 * - 글: 1분에 1개 / 점수: 10초에 1번
 * - 확인과 기록을 데이터베이스 함수(claim_write_slot) 하나에서 처리해서,
 *   동시에 여러 요청을 보내도 한 번만 통과해요.
 * - 기록은 write_logs 테이블에 남고, 하루가 지난 기록은 자동으로 지워져요.
 *
 * @returns 저장해도 되면 true, 너무 빨리 다시 시도했으면 false
 */
export async function claimWriteSlot(ipHash: string, action: WriteAction): Promise<boolean> {
  const { data, error } = await getAdminClient().rpc("claim_write_slot", {
    p_ip_hash: ipHash,
    p_action: action,
    p_window_seconds: RATE_LIMIT_SECONDS[action],
  });
  if (error) throw new Error(`claim_write_slot 실패: ${error.code || error.message || "unknown"}`);
  return data === true;
}

export type QuotaAction = keyof typeof RATE_LIMIT_QUOTAS;

/**
 * 정해진 시간 안에 정해진 횟수까지 허용하는 도배 방지 (방 만들기·방 들어가기)
 * claim_write_quota 함수가 확인과 기록을 한 번에 처리해요.
 */
export async function claimWriteQuota(ipHash: string, action: QuotaAction): Promise<boolean> {
  const { windowSeconds, maxCount } = RATE_LIMIT_QUOTAS[action];
  const { data, error } = await getAdminClient().rpc("claim_write_quota", {
    p_ip_hash: ipHash,
    p_action: action,
    p_window_seconds: windowSeconds,
    p_max_count: maxCount,
  });
  if (error) throw new Error(`claim_write_quota 실패: ${error.code || error.message || "unknown"}`);
  return data === true;
}
