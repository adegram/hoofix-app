package com.hoofix.app.core

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.core.content.edit
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Keeps the login on this phone, locked with a key that never leaves the Android Keystore. */
class SecureStore(context: Context) {
    private val prefs = context.getSharedPreferences("hoofix", Context.MODE_PRIVATE)

    private fun key(): SecretKey {
        val store = KeyStore.getInstance(STORE).apply { load(null) }
        (store.getKey(ALIAS, null) as? SecretKey)?.let { return it }
        val spec = KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build()
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, STORE).apply { init(spec) }.generateKey()
    }

    var token: String?
        // If the phone's keys were reset, the old login can't be read, so they sign in again.
        get() = runCatching {
            val raw = Base64.decode(prefs.getString("token", null) ?: return null, Base64.NO_WRAP)
            Cipher.getInstance(MODE).apply { init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, raw, 0, 12)) }.doFinal(raw, 12, raw.size - 12).decodeToString()
        }.getOrNull()
        set(value) {
            if (value == null) return prefs.edit { remove("token") }
            runCatching {
                val cipher = Cipher.getInstance(MODE).apply { init(Cipher.ENCRYPT_MODE, key()) }
                prefs.edit { putString("token", Base64.encodeToString(cipher.iv + cipher.doFinal(value.encodeToByteArray()), Base64.NO_WRAP)) }
            }
        }

    var side: Side
        get() = if (prefs.getString("side", "") == "fixer") Side.Fixer else Side.Client
        set(value) = prefs.edit { putString("side", if (value == Side.Fixer) "fixer" else "client") }

    private companion object {
        const val STORE = "AndroidKeyStore"
        const val ALIAS = "hoofix"
        const val MODE = "AES/GCM/NoPadding"
    }
}
