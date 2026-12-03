package com.p3678.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (!Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) return;
        SharedPreferences prefs = context.getSharedPreferences(ReminderReceiver.PREFS, Context.MODE_PRIVATE);
        if (prefs.getBoolean("remind", false)) {
            ReminderReceiver.schedule(context, prefs.getInt("remind_hour", 21));
        }
    }
}
