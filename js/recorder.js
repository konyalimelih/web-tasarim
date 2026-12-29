(() => {
  'use strict';

  const App = (window.SudeApp = window.SudeApp || {});
  const { sanitizeFilename } = App.util;

  function createRecorder(opts) {
    let isRecording = false;
    let stopScheduled = false;
    let mediaRecorder = null;
    let recordedChunks = [];
    let recordedMime = '';
    let lastStatusSec = -1;

    function pickSupportedMime() {
      const candidates = [
        'video/mp4;codecs=avc1.42E01E',
        'video/mp4',
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm'
      ];
      for (const mime of candidates) {
        if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(mime)) {
          return mime;
        }
      }
      return '';
    }

    function start() {
      if (isRecording) return;
      if (typeof window.MediaRecorder === 'undefined') {
        opts.setStatus('Tarayıcınız video kaydını desteklemiyor');
        return;
      }

      const mimeType = pickSupportedMime();
      if (!mimeType) {
        opts.setStatus('Tarayıcınız uygun bir video biçimini desteklemiyor');
        return;
      }

      try {
        recordedChunks = [];
        recordedMime = mimeType;
        stopScheduled = false;
        lastStatusSec = -1;

        const stream = opts.canvas.captureStream(30);
        mediaRecorder = new MediaRecorder(stream, {
          mimeType,
          videoBitsPerSecond: 8_000_000
        });

        mediaRecorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            recordedChunks.push(ev.data);
          }
        };

        mediaRecorder.onerror = (ev) => {
          const msg = (ev && ev.error && ev.error.message) ? ev.error.message : 'Bilinmeyen kayıt hatası';
          opts.setStatus(`Kayıt hatası: ${msg}`);
          isRecording = false;
          stopScheduled = false;
          opts.setControlsDisabled(false);
        };

        mediaRecorder.onstop = () => {
          try {
            const isMp4 = recordedMime.includes('mp4');
            const ext = isMp4 ? 'mp4' : 'webm';
            const blob = new Blob(recordedChunks, { type: recordedMime || `video/${ext}` });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${sanitizeFilename(opts.getActiveName())}-gul.${ext}`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            opts.setStatus('İndirildi ✓');
          } catch (err) {
            opts.setStatus(`İndirme hatası: ${err && err.message ? err.message : err}`);
          } finally {
            isRecording = false;
            stopScheduled = false;
            mediaRecorder = null;
            opts.setControlsDisabled(false);
            opts.onResetClock();
          }
        };

        opts.onPrepareScene();
        const durSec = Math.round(opts.getDuration());
        isRecording = true;
        opts.setControlsDisabled(true);
        opts.setStatus(`Kaydediliyor… 0 / ${durSec} sn (sekmeyi açık tutun)`);
        opts.onResetClock();
        opts.renderFrame(0);
        mediaRecorder.start(100);
      } catch (err) {
        isRecording = false;
        stopScheduled = false;
        opts.setControlsDisabled(false);
        opts.setStatus(`Kayıt başlatılamadı: ${err && err.message ? err.message : err}`);
      }
    }

    function tick(elapsed, dur) {
      const durSec = Math.round(dur);
      if (elapsed >= dur) {
        opts.renderFrame(dur);
        if (!stopScheduled && mediaRecorder && mediaRecorder.state === 'recording') {
          stopScheduled = true;
          opts.setStatus(`Kaydediliyor… ${durSec} / ${durSec} sn (sekmeyi açık tutun)`);
          const mr = mediaRecorder;
          setTimeout(() => {
            if (mr && mr.state === 'recording') {
              mr.stop();
            }
          }, 150);
        }
        return dur;
      }
      opts.renderFrame(elapsed);
      const sec = Math.floor(elapsed);
      if (sec !== lastStatusSec) {
        lastStatusSec = sec;
        opts.setStatus(`Kaydediliyor… ${sec} / ${durSec} sn (sekmeyi açık tutun)`);
      }
      return elapsed;
    }

    return {
      start,
      tick,
      isRecording: () => isRecording
    };
  }

  App.recorder = { createRecorder };
})();
