package br.com.ofertahub.totem;

import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

/**
 * Totem shell: portrait (manifest), keep screen on, immersive sticky bars.
 *
 * Device Owner lock-task / kiosk mode is intentionally NOT enabled. To pin the
 * app as a dedicated device later (after provisioning Device Owner):
 *
 *   // startLockTask();
 *
 * See apps/totem/README.md.
 */
public class MainActivity extends BridgeActivity {
	@Override
	protected void onCreate(Bundle savedInstanceState) {
		super.onCreate(savedInstanceState);
		getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
		enterImmersive();
	}

	@Override
	public void onWindowFocusChanged(boolean hasFocus) {
		super.onWindowFocusChanged(hasFocus);
		if (hasFocus) enterImmersive();
	}

	private void enterImmersive() {
		final View decor = getWindow().getDecorView();
		decor.setSystemUiVisibility(
			View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
				| View.SYSTEM_UI_FLAG_FULLSCREEN
				| View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
				| View.SYSTEM_UI_FLAG_LAYOUT_STABLE
				| View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
				| View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
		);
	}
}
