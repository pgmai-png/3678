package com.p3678.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

public class MainActivity extends Activity {
    private static final String BASE_URL = "https://pgmai-png.github.io/3678/";
    private static final String HOST = "pgmai-png.github.io";
    private static final int BG = Color.parseColor("#070A15");
    private static final int REQ_NOTIF = 1001;
    private WebView webView;
    private int pendingHour = -1;
    private boolean pendingTest = false;
    private OnBackInvokedCallback backCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window w = getWindow();
        // Desde Android 15 (API 35) la app ocupa toda la pantalla siempre: el color de las barras lo da
        // el fondo y el contenido se separa de ellas con márgenes (ver applyInsets). Antes, color clásico.
        if (Build.VERSION.SDK_INT < 35) {
            w.setStatusBarColor(BG);
            w.setNavigationBarColor(BG);
        }

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(BG);
        webView = new WebView(this);
        webView.setBackgroundColor(BG);
        root.addView(webView, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);
        applyInsets(root);
        lightSystemIcons(w);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);

        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, false);

        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                // Solo la propia app se abre dentro; cualquier otra web (incluidos pagos) va al navegador
                if ("https".equals(uri.getScheme()) && HOST.equals(uri.getHost()) && String.valueOf(uri.getPath()).startsWith("/3678")) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (Exception ignored) { }
                return true;
            }

            @Override
            public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
                super.doUpdateVisitedHistory(view, url, isReload);
                syncBackCallback();
            }
        });

        webView.addJavascriptInterface(new NativeBridge(), "AndroidApp");
        registerBack();
        webView.loadUrl(resolveStartUrl(getIntent()));
    }

    // Márgenes de las barras del sistema, el recorte de cámara y el teclado (API 36 no admite excluirse)
    private void applyInsets(View root) {
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
            } else {
                v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            }
            return insets;
        });
    }

    // Fondo oscuro → iconos claros en las barras
    private void lightSystemIcons(Window w) {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = w.getInsetsController();
            if (c != null) c.setSystemBarsAppearance(0,
                WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
        }
    }

    // Atrás: con API 36 el gesto predictivo ya no llama a onBackPressed. Mientras la web tenga
    // historial (hojas abiertas, pestañas), Atrás retrocede dentro; si no, el sistema cierra la app.
    private void registerBack() {
        if (Build.VERSION.SDK_INT < 33) return;
        backCallback = () -> { if (webView != null && webView.canGoBack()) webView.goBack(); };
    }

    private boolean backRegistered = false;
    private void syncBackCallback() {
        if (Build.VERSION.SDK_INT < 33 || backCallback == null || webView == null) return;
        boolean want = webView.canGoBack();
        if (want && !backRegistered) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, backCallback);
            backRegistered = true;
        } else if (!want && backRegistered) {
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(backCallback);
            backRegistered = false;
        }
    }

    private boolean canNotify() {
        return Build.VERSION.SDK_INT < 33 || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }

    private void saveAndSchedule(int hour) {
        SharedPreferences prefs = getSharedPreferences(ReminderReceiver.PREFS, MODE_PRIVATE);
        prefs.edit().putBoolean("remind", true).putInt("remind_hour", hour).apply();
        ReminderReceiver.schedule(this, hour);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_NOTIF && grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            if (pendingHour >= 0) { saveAndSchedule(pendingHour); pendingHour = -1; }
            if (pendingTest) {
                pendingTest = false;
                ReminderReceiver.showNotification(this, "3678% · prueba", "Así te llegará el recordatorio diario.");
            }
        } else {
            pendingHour = -1;
            pendingTest = false;
        }
    }

    private final class NativeBridge {
        @JavascriptInterface public boolean isNativeApp() { return true; }
        // Versión distribuida en tiendas: la web oculta la compra de Pro (Google Play exige su propio cobro)
        @JavascriptInterface public boolean isStoreBuild() { return true; }
        @JavascriptInterface public boolean hasNotificationPermission() { return canNotify(); }
        @JavascriptInterface public boolean scheduleDailyReminder(int hour) {
            if (hour < 0 || hour > 23) return false;
            if (!canNotify()) {
                pendingHour = hour;
                runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF));
                return false;
            }
            saveAndSchedule(hour);
            return true;
        }
        // La web avisa cuando hoy está cumplido (o deja de estarlo) para que el recordatorio no moleste
        @JavascriptInterface public void setTodayMet(String day) {
            String d = day == null ? "" : day;
            if (!d.isEmpty() && !d.matches("\\d{4}-\\d{2}-\\d{2}")) return;
            getSharedPreferences(ReminderReceiver.PREFS, MODE_PRIVATE).edit().putString("met_day", d).apply();
        }
        @JavascriptInterface public void cancelDailyReminder() {
            SharedPreferences prefs = getSharedPreferences(ReminderReceiver.PREFS, MODE_PRIVATE);
            prefs.edit().putBoolean("remind", false).apply();
            ReminderReceiver.cancel(MainActivity.this);
        }
        @JavascriptInterface public boolean showTestNotification() {
            if (!canNotify()) {
                pendingTest = true;
                runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF));
                return false;
            }
            ReminderReceiver.showNotification(MainActivity.this, "3678% · prueba", "Así te llegará el recordatorio diario.");
            return true;
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String url = resolveStartUrl(intent);
        if (webView != null && url != null) webView.loadUrl(url);
    }

    // Solo se aceptan enlaces de la propia app (el intent-filter ya lo limita; doble control)
    private String resolveStartUrl(Intent intent) {
        if (intent != null && Intent.ACTION_VIEW.equals(intent.getAction()) && intent.getData() != null) {
            Uri u = intent.getData();
            if ("https".equals(u.getScheme()) && HOST.equals(u.getHost()) && String.valueOf(u.getPath()).startsWith("/3678")) return u.toString();
        }
        return BASE_URL;
    }

    // Android 12 y anteriores (sin gesto predictivo)
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }
}
