package com.example.easytrack

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Shader
import android.os.SystemClock
import android.util.AttributeSet
import android.view.View
import kotlin.math.PI
import kotlin.math.sin

/** Linha de eletrocardiograma animada (só decorativa). */
class EcgView(context: Context, attrs: AttributeSet? = null) : View(context, attrs) {

    private val d = resources.displayMetrics.density
    private val periodo = 170f * d
    private val path = Path()
    private val pincel = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 2.5f * d
        strokeJoin = Paint.Join.ROUND
        strokeCap = Paint.Cap.ROUND
        color = Color.WHITE
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        pincel.shader = LinearGradient(
            0f, 0f, w.toFloat(), 0f,
            intArrayOf(Color.WHITE, Color.WHITE, 0x33FFFFFF),
            floatArrayOf(0f, 0.5f, 1f),
            Shader.TileMode.CLAMP,
        )
    }

    private fun onda(t: Float): Float = when {
        t < 0.30f -> 0f
        t < 0.38f -> -0.15f * sin(((t - 0.30f) / 0.08f) * PI).toFloat()
        t < 0.52f -> 0f
        t < 0.56f -> 0.12f * ((t - 0.52f) / 0.04f)
        t < 0.60f -> lerp(0.12f, -0.95f, (t - 0.56f) / 0.04f)
        t < 0.65f -> lerp(-0.95f, 0.8f, (t - 0.60f) / 0.05f)
        t < 0.69f -> lerp(0.8f, 0f, (t - 0.65f) / 0.04f)
        t < 0.72f -> 0f
        t < 0.84f -> -0.2f * sin(((t - 0.72f) / 0.12f) * PI).toFloat()
        else -> 0f
    }

    private fun lerp(a: Float, b: Float, f: Float) = a + ((b - a) * f)

    override fun onDraw(canvas: Canvas) {
        val meio = height / 2f
        val amp = height * 0.42f
        val fase = (SystemClock.uptimeMillis() % 3000L) / 3000f * periodo
        path.reset()
        var x = 0f
        while (x <= width) {
            val t = ((x + fase) % periodo) / periodo
            val y = meio + onda(t) * amp
            if (x == 0f) path.moveTo(x, y) else path.lineTo(x, y)
            x += 2f * d
        }
        canvas.drawPath(path, pincel)
        postInvalidateOnAnimation()
    }
}
