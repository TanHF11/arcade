export const AUTH_REASON_LABEL: Record<string, string> = {
  USERNAME_TAKEN: "用户名已被占用",
  INVALID_CREDENTIALS: "用户名或密码错误",
  WEAK_PASSWORD: "密码至少 8 位",
  INVALID_USERNAME: "用户名需 3–24 位字母/数字/下划线",
  ALREADY_REGISTERED: "当前账号已注册",
  UNAUTHENTICATED: "请先登录",
  NETWORK: "网络不可用",
};

export function authReasonLabel(reason: string | undefined): string {
  return AUTH_REASON_LABEL[reason ?? ""] ?? "操作失败";
}
