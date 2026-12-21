package cn.neu.zhizhangdongda;

/**
 * 公共源码仓库默认的空实现：直接从开源仓库构建时，客户端将平滑使用标准学校官方 WebView 登录通道。
 */
public final class FastAuthProviderFactory {
    private FastAuthProviderFactory() {
    }

    public static AcademicHttpHelper.FastAuthClient create(
            AcademicHttpHelper.KeyValueStore store,
            AcademicHttpHelper.HttpTransport transport) {
        return null;
    }
}
