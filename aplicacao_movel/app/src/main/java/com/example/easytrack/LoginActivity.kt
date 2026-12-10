package com.example.easytrack

import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.google.android.material.button.MaterialButton

class LoginActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
        )
        setContentView(R.layout.activity_login)

        ViewCompat.setOnApplyWindowInsetsListener(findViewById(R.id.main)) { v, insets ->
            val barras = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime()
            )
            v.setPadding(barras.left, barras.top, barras.right, barras.bottom)
            insets
        }

        val etEmail = findViewById<EditText>(R.id.etEmail)
        val etPass = findViewById<EditText>(R.id.etPass)

        findViewById<MaterialButton>(R.id.btnEntrar).setOnClickListener {
            if (etEmail.text.isBlank() || etPass.text.isBlank()) {
                Toast.makeText(this, "Preenche o email e a palavra-passe", Toast.LENGTH_SHORT).show()
            } else {
                // TODO: aqui vai o pedido de login à API.
                startActivity(Intent(this, MainActivity::class.java))
                finish()
            }
        }

        val emBreve = { _: android.view.View ->
            Toast.makeText(this, "Disponível em breve", Toast.LENGTH_SHORT).show()
        }
        findViewById<TextView>(R.id.tvEsqueceu).setOnClickListener(emBreve)
        findViewById<TextView>(R.id.tvCriarConta).setOnClickListener {
            startActivity(Intent(this, CriarContaActivity::class.java))
        }
    }
}
