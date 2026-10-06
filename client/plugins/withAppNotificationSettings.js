/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs/promises');
const path = require('path');

const {
  withDangerousMod,
  withMainApplication,
} = require('expo/config-plugins');

const MODULE_SOURCE = `package com.everestcanteen.app.notification

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager

class AppNotificationSettingsModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = NAME

  @ReactMethod
  fun openAppNotificationSettings(promise: Promise) {
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.resolve(false)
      return
    }
    val targetPackage = activity.packageName
    val intent =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
          .putExtra(Settings.EXTRA_APP_PACKAGE, targetPackage)
      } else {
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
          .setData(Uri.fromParts("package", targetPackage, null))
      }
    activity.startActivity(intent)
    promise.resolve(true)
  }

  companion object {
    const val NAME = "AppNotificationSettings"
  }
}

class AppNotificationSettingsPackage : ReactPackage {

  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(AppNotificationSettingsModule(reactContext))

  override fun createViewManagers(
    reactContext: ReactApplicationContext
  ): List<ViewManager<in Nothing, in Nothing>> = emptyList()
}
`;

async function writeModuleSource(config) {
  const packageDir = path.join(
    config.modRequest.platformProjectRoot,
    'app/src/main/java/com/everestcanteen/app/notification',
  );
  await fs.mkdir(packageDir, { recursive: true });
  await fs.writeFile(
    path.join(packageDir, 'AppNotificationSettingsModule.kt'),
    MODULE_SOURCE,
    'utf8',
  );
  return config;
}

function registerPackage(config) {
  if (config.modResults.contents.includes('AppNotificationSettingsPackage')) {
    return config;
  }
  let contents = config.modResults.contents;
  contents = contents.replace(
    /^(import com\.facebook\.react\.PackageList\s*$\n)/m,
    'import com.everestcanteen.app.notification.AppNotificationSettingsPackage\n$1',
  );
  contents = contents.replace(
    /(\.packages\.apply \{\s*$\n)/m,
    '$1          add(AppNotificationSettingsPackage())\n',
  );
  config.modResults.contents = contents;
  return config;
}

module.exports = function withAppNotificationSettings(config) {
  config = withDangerousMod(config, ['android', writeModuleSource]);
  config = withMainApplication(config, registerPackage);
  return config;
};
