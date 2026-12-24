import { useEffect, useRef } from 'react';

const ParticleBackground = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let particles = [];
    let time = 0;
    const mouse = { x: null, y: null, radius: width < 768 ? 130 : 190 };

    const getParticleCount = () => (width < 768 ? 140 : 280);

    const resizeCanvas = () => {
      const prevWidth = width;
      const prevHeight = height;
      width = window.innerWidth;
      height = window.innerHeight;
      mouse.radius = width < 768 ? 130 : 190;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (particles.length === 0) {
        init();
        return;
      }

      const scaleX = prevWidth > 0 ? width / prevWidth : 1;
      const scaleY = prevHeight > 0 ? height / prevHeight : 1;
      particles.forEach((p) => {
        p.x *= scaleX;
        p.y *= scaleY;
        p.baseX *= scaleX;
        p.baseY *= scaleY;
      });
    };

    class Particle {
      constructor() {
        this.x = Math.random() * width;
        this.y = Math.random() * height;

        const rand = Math.random();
        if (rand < 0.55) {
          this.size = Math.random() * 0.9 + 0.6;
          this.opacity = Math.random() * 0.16 + 0.24;
          this.rgb = Math.random() > 0.5 ? '148, 184, 134' : '125, 166, 110';
          this.speedFactor = 0.7;
        } else if (rand < 0.85) {
          this.size = Math.random() * 1.1 + 1.2;
          this.opacity = Math.random() * 0.18 + 0.36;
          this.rgb = '94, 139, 74';
          this.speedFactor = 1.15;
        } else {
          this.size = Math.random() * 1.2 + 2.0;
          this.opacity = Math.random() * 0.16 + 0.42;
          this.rgb = '74, 110, 58';
          this.speedFactor = 1.5;
        }

        this.baseX = this.x;
        this.baseY = this.y;

        // Clear, lively ambient drift in varied directions
        const angle = Math.random() * Math.PI * 2;
        const speed = (Math.random() * 0.45 + 0.25) * this.speedFactor;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;

        // Smooth glide velocity for cursor interaction
        this.pushVx = 0;
        this.pushVy = 0;
        this.swayOffset = Math.random() * Math.PI * 2;
        this.swaySpeed = Math.random() * 0.015 + 0.008;
        this.density = Math.random() * 18 + 10;
      }

      draw() {
        const fadeStart = height * 0.78;
        let finalAlpha = this.opacity;

        if (this.y > fadeStart && height > fadeStart) {
          const fadeFactor = 1 - (this.y - fadeStart) / (height - fadeStart);
          finalAlpha = this.opacity * Math.max(0.15, fadeFactor);
        }

        if (finalAlpha <= 0) return;

        ctx.fillStyle = `rgba(${this.rgb}, ${finalAlpha})`;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
      }

      update() {
        // Active continuous drift with subtle organic sway
        this.baseX += this.vx + Math.sin(time * this.swaySpeed + this.swayOffset) * 0.18;
        this.baseY += this.vy + Math.cos(time * this.swaySpeed + this.swayOffset) * 0.18;

        // Wrap both base and live positions to prevent cross-screen streaks
        if (this.baseX < -10) {
          this.baseX += width + 20;
          this.x += width + 20;
        } else if (this.baseX > width + 10) {
          this.baseX -= width + 20;
          this.x -= width + 20;
        }

        if (this.baseY < -10) {
          this.baseY += height + 20;
          this.y += height + 20;
        } else if (this.baseY > height + 10) {
          this.baseY -= height + 20;
          this.y -= height + 20;
        }

        // Cursor repulsion with smooth glide inertia
        if (mouse.x !== null && mouse.y !== null) {
          const dx = mouse.x - this.x;
          const dy = mouse.y - this.y;
          const distance = Math.sqrt(dx * dx + dy * dy);

          if (distance > 0 && distance < mouse.radius) {
            const force = (mouse.radius - distance) / mouse.radius;
            const nx = dx / distance;
            const ny = dy / distance;
            this.pushVx -= nx * force * (this.density * 0.085);
            this.pushVy -= ny * force * (this.density * 0.085);
          }
        }

        // Apply glide momentum and damping
        this.x += this.pushVx;
        this.y += this.pushVy;
        this.pushVx *= 0.86;
        this.pushVy *= 0.86;

        // Spring back toward drifting anchor position
        this.x += (this.baseX - this.x) * 0.1;
        this.y += (this.baseY - this.y) * 0.1;
      }
    }

    const init = () => {
      particles = [];
      const count = getParticleCount();
      for (let i = 0; i < count; i++) {
        particles.push(new Particle());
      }
    };

    const animate = () => {
      time += 1;
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < particles.length; i++) {
        particles[i].update();
        particles[i].draw();
      }
      animationFrameId = requestAnimationFrame(animate);
    };

    const handleMouseMove = (event) => {
      mouse.x = event.clientX;
      mouse.y = event.clientY;
    };

    const handleTouchMove = (event) => {
      if (event.touches.length > 0) {
        mouse.x = event.touches[0].clientX;
        mouse.y = event.touches[0].clientY;
      }
    };

    const clearPointer = () => {
      mouse.x = null;
      mouse.y = null;
    };

    const handleMouseOut = (event) => {
      if (!event.relatedTarget && !event.toElement) {
        clearPointer();
      }
    };

    resizeCanvas();
    animate();

    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', clearPointer, { passive: true });
    window.addEventListener('mouseout', handleMouseOut);
    window.addEventListener('blur', clearPointer);

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', clearPointer);
      window.removeEventListener('mouseout', handleMouseOut);
      window.removeEventListener('blur', clearPointer);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 opacity-80"
    />
  );
};

export default ParticleBackground;
