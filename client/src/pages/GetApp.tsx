import { Link } from 'react-router';
import { Check, Download, MoreVertical, Plus, Share, Smartphone } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { Button, btn } from '../components/ui/Button';
import { useInstall } from '../features/app/useInstall';
import { ANDROID_APK_URL, isAndroid, isIOS } from '../features/app/platform';
import { useToast } from '../components/ui/Toast';

const Step = ({ n, children }: { n: number; children: React.ReactNode }) => (
  <li className="flex gap-3">
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-paper">{n}</span>
    <span className="pt-0.5 text-sm text-ink-2">{children}</span>
  </li>
);

/** How to install LOOME on a phone: native Android app, or the installable web app on iPhone and Android. */
export default function GetApp() {
  useSeo('Get the LOOME app', 'Install LOOME on Android or iPhone.');
  const { installed, canPrompt, install } = useInstall();
  const toast = useToast();
  const ios = isIOS();
  const android = isAndroid();

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <p className="eyebrow">LOOME on your phone</p>
      <h1 className="mt-2 text-4xl sm:text-5xl">Get the app</h1>
      <p className="mt-3 max-w-xl text-muted">One app for customers, tailors and designers, and admins. Sign in with your usual account and LOOME opens the right space for you.</p>

      {installed && (
        <p className="mt-6 flex items-center gap-2 rounded-2xl bg-sage/10 p-4 text-sm text-sage"><Check className="h-4 w-4" />You're already using the installed app.</p>
      )}

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <section className={`card p-6 ${android ? 'ring-2 ring-ink' : ''}`} aria-labelledby="android-h">
          <div className="flex items-center gap-2"><Smartphone className="h-5 w-5" /><h2 id="android-h" className="text-2xl">Android</h2></div>
          <p className="mt-1 text-xs text-muted">Android 7 or newer, including Android 15</p>

          <h3 className="mt-5 text-sm font-semibold">Option 1 · Android app (APK)</h3>
          <ol className="mt-3 space-y-3">
            <Step n={1}>Download the app file below.</Step>
            <Step n={2}>Open it. If Android asks, allow your browser to install unknown apps.</Step>
            <Step n={3}>Tap <b>Install</b>, then open LOOME from your home screen.</Step>
          </ol>
          <a href={ANDROID_APK_URL} className={btn('primary', 'md', 'mt-5 w-full')}><Download className="h-4 w-4" />Download for Android</a>
          <p className="mt-2 text-[11px] text-muted">Test build, not yet on Google Play, so Android shows a warning for apps from outside the Play Store.</p>

          <h3 className="mt-6 text-sm font-semibold">Option 2 · Install from Chrome</h3>
          {canPrompt ? (
            <Button variant="secondary" className="mt-3 w-full" onClick={async () => { if (await install()) toast.success('LOOME installed'); }}><Plus className="h-4 w-4" />Install LOOME</Button>
          ) : (
            <ol className="mt-3 space-y-3">
              <Step n={1}>Open this page in Chrome.</Step>
              <Step n={2}>Tap the menu <MoreVertical className="inline h-4 w-4" /> and choose <b>Install app</b> or <b>Add to Home screen</b>.</Step>
            </ol>
          )}
        </section>

        <section className={`card p-6 ${ios ? 'ring-2 ring-ink' : ''}`} aria-labelledby="ios-h">
          <div className="flex items-center gap-2"><Smartphone className="h-5 w-5" /><h2 id="ios-h" className="text-2xl">iPhone & iPad</h2></div>
          <p className="mt-1 text-xs text-muted">iOS 15 or newer, including iOS 17</p>

          <h3 className="mt-5 text-sm font-semibold">Install from Safari</h3>
          <ol className="mt-3 space-y-3">
            <Step n={1}>Open this page in <b>Safari</b>.</Step>
            <Step n={2}>Tap <b>Share</b> <Share className="inline h-4 w-4" /> at the bottom of the screen.</Step>
            <Step n={3}>Scroll and tap <b>Add to Home Screen</b>, then <b>Add</b>.</Step>
          </ol>
          <p className="mt-4 rounded-xl bg-paper-2 p-3 text-xs text-ink-2">LOOME then opens full screen from its own icon, like any other app, and stays signed in.</p>

          <h3 className="mt-6 text-sm font-semibold">App Store / TestFlight</h3>
          <p className="mt-2 text-sm text-muted">The native iPhone app is ready to build. Installing it on an iPhone requires an Apple Developer account and goes through TestFlight. It is not on the App Store yet.</p>
        </section>
      </div>

      <p className="mt-10 text-sm text-muted">Sellers manage orders, capacity and earnings from <Link to="/seller" className="link">the seller dashboard</Link>, and admins from <Link to="/admin" className="link">the admin portal</Link>. Both work in the app.</p>
    </div>
  );
}
