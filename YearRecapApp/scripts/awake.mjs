// Keeps this PC from falling asleep while the AI is working. It changes no Windows setting: Windows forgets about it as
// soon as this program stops. The screen may still turn off, and closing the lid still puts the PC to sleep.
import { spawn } from 'node:child_process';

const ASK = `$w = Add-Type -PassThru -Name Awake -Namespace Rolled -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint flags);'
if ($w::SetThreadExecutionState([uint32]2147483649) -ne 0) { 'awake' }
[void][Console]::In.ReadLine()`;

export function stayAwake() {
  if (process.platform !== 'win32') return { ready: Promise.resolve(false), stop() {} };
  // It waits for a line that never comes, and ends when this program does.
  const helper = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ASK], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
  helper.stdin.on('error', () => {});
  const ready = new Promise((resolve) => {
    helper.stdout.once('data', (text) => resolve(String(text).startsWith('awake')));
    helper.once('error', () => resolve(false));
    helper.once('exit', () => resolve(false));
  });
  return { ready, stop: () => helper.stdin.end(), helper };
}
