package com.p3678.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Window;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    private static final String BASE_URL = "https://pgmai-png.github.io/3678/";
    private static final int REQ_NOTIF = 1001;
    private WebView webView;
    private int pendingHour = -1;
    private boolean pendingTest = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window w = getWindow();
        w.setStatusBarColor(Color.parseColor("#070A15"));
        w.setNavigationBarColor(Color.parseColor("#070A15"));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#070A15"));
        setContentView(webView);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setMediaPlaybackRequiresUserGesture(false);

        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);

        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String host = uri.getHost();
                if ("pgmai-png.github.io".equals(host)) return false;
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
                return true;
            }
        });

        webView.addJavascriptInterface(new NativeBridge(), "AndroidApp");
        webView.loadUrl(resolveStartUrl(getIntent()));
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
        @JavascriptInterface public boolean hasNotificationPermission() { return canNotify(); }
        @JavascriptInterface public boolean scheduleDailyReminder(int hour) {
            if (!canNotify()) {
                pendingHour = hour;
                runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF));
                return false;
            }
            saveAndSchedule(hour);
            return true;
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

    private String resolveStartUrl(Intent intent) {
        if (intent != null && Intent.ACTION_VIEW.equals(intent.getAction()) && intent.getData() != null) {
            return intent.getData().toString();
        }
        return BASE_URL;
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }
}
