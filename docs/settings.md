# Settings

Everything is saved in your browser only.

## Processing: parallel or sequential

Open **Settings**, then **Processing**.

| | What happens | Good for |
| --- | --- | --- |
| **Parallel** (default) | Several workers share the tries | Long messages, many keywords |
| **Sequential** | One worker, one try after another, in order | Watching each try, saving power |

Both give exactly the same results. You can switch during a scan.

The same setting covers videos: parallel reads up to three frames at once, sequential reads one.

## Power

Next to the Start button. It sets how many workers parallel may use, and has no effect in sequential.

| Power | Workers |
| --- | --- |
| Saver | 1 |
| Balanced (default) | Half of your CPU threads |
| Max | All but one |

The line under Power says what your choices add up to on your device. Short scans use fewer workers when
there aren't enough tries to go around. For a small job, starting workers can take longer than the
decoding, so parallel isn't always faster.

## Battery

**Pause when I switch tabs** holds a scan while the tab is hidden and continues when you come back.
It does not pause reading a photo or video.

## Look and reading

Six themes, text size up to 200%, an easier-to-read font, extra line spacing, reduced motion, and
progress messages for screen readers. **Reset look to defaults** changes only these and the battery
setting, never your words, packs, power or processing.
