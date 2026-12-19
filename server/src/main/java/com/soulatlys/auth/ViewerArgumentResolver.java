package com.soulatlys.auth;

import java.util.regex.Pattern;
import org.springframework.context.annotation.Lazy;
import org.springframework.core.MethodParameter;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

/** Controller 方法参数里写 Viewer 即可拿到当前用户或游客。 */
@Component
public class ViewerArgumentResolver implements HandlerMethodArgumentResolver {

    private static final Pattern CLIENT_ID = Pattern.compile("^[A-Za-z0-9_-]{8,64}$");

    private final AuthService auth;

    public ViewerArgumentResolver(@Lazy AuthService auth) {
        this.auth = auth;
    }

    @Override
    public boolean supportsParameter(MethodParameter parameter) {
        return parameter.getParameterType().equals(Viewer.class);
    }

    @Override
    public Object resolveArgument(
            MethodParameter parameter,
            ModelAndViewContainer mavContainer,
            NativeWebRequest request,
            WebDataBinderFactory binderFactory) {
        Long userId = auth.userIdForToken(bearer(request.getHeader("Authorization"))).orElse(null);
        String clientId = request.getHeader("X-Client-Id");
        if (clientId != null && !CLIENT_ID.matcher(clientId).matches()) clientId = null;
        return new Viewer(userId, clientId);
    }

    static String bearer(String header) {
        if (header == null || !header.startsWith("Bearer ")) return null;
        String token = header.substring(7).trim();
        return token.isEmpty() ? null : token;
    }
}
