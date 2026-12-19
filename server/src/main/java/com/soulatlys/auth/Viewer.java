package com.soulatlys.auth;

import com.soulatlys.common.ApiException;

/**
 * 当前请求的人：登录用户（userId）或游客（前端每台设备生成的 X-Client-Id）。
 * 每日一牌、答案之书的次数按 subjectKey 计算。
 */
public record Viewer(Long userId, String clientId) {

    public boolean loggedIn() {
        return userId != null;
    }

    public static String userKey(long userId) {
        return "u:" + userId;
    }

    public static String guestKey(String clientId) {
        return "c:" + clientId;
    }

    public String subjectKey() {
        if (userId != null) return userKey(userId);
        if (clientId != null) return guestKey(clientId);
        throw ApiException.badRequest("CLIENT_ID_REQUIRED", "缺少设备编号");
    }

    public long requireUser() {
        if (userId == null) throw ApiException.unauthorized();
        return userId;
    }
}
