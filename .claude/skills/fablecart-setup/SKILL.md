---
name: fablecart-setup
description: Install Fablecart, the console that builds and plays the games of this folder, then update it, change its version, add a language, repair it or remove it. Load it when the console is not installed yet, when the player asks to install, update or remove Fablecart, or when its command fails or cannot be found.
---

# Install and look after Fablecart

The console is one program, the same for all the games. It is always at the same place, whatever its version. Below, `FABLECART` means this full path. Always type it in
full, even when the player has the short command: that one is for them.

| System | `FABLECART` |
|---|---|
| Linux, and WSL on Windows | `~/.local/share/fablecart/current/fablecart` |
| Windows, in PowerShell or in the shell of Git | `~/AppData/Local/Fablecart/current/fablecart.exe` |
| Mac | `~/'Library/Application Support/Fablecart/current/fablecart'` |

Talk to the player in their language, in simple words. Write it down in `games/PLAYER.md`, one line such as `Language: French (fr)`, before the first step: it is the one they write to you in. If you cannot
tell, because they only typed a command or a word that many languages have, ask them first. An update of this folder never touches that file. They may not know what a terminal or a compiler is: say what will change on their computer, and ask one
question at a time.

## Install

1. **Look first.** `FABLECART --version` answers: it is installed, go to "Afterwards". Otherwise, look at the system: Linux on `x86_64` or `aarch64`, Mac with an Apple or an Intel processor, from macOS 13,
   Windows 10 and 11. Nothing else works: say so and stop here. An agent that runs inside WSL installs the one for Linux.
2. **Ask how**, and wait for the answer:
   - **Download it** (recommended): 20 MB, one minute. It was compiled by GitHub from the public sources.
   - **Compile it here**, for whoever does not want to run a program compiled elsewhere: on Linux, Mac, or in WSL. About 200 MB to download, 2 GB on the disk while it works, and five to fifteen
     minutes. It needs Rust, a C compiler and Python 3.11. One tool still arrives compiled by its authors, the one of TypeScript, and so does the kit that makes WebAssembly. On Windows without WSL,
     only the download exists: say so.
3. **Do it**, with the tools that you prefer on this system. None of it needs administrator rights. If something is missing, ask before you install it.

   To download, in a temporary folder:
   - From https://github.com/docteurzoidberg/fablecart/releases/latest take `SHA256SUMS` and the archive of this computer, `fablecart-VERSION-SYSTEM.tar.gz`. `SYSTEM` is `linux-x86_64`,
     `linux-aarch64`, `windows-x86_64`, `windows-aarch64` (ARM processor), `macos-aarch64` (Apple processor) or `macos-x86_64` (Intel). `SHA256SUMS` gives the exact names, and each file is at
     `https://github.com/docteurzoidberg/fablecart/releases/latest/download/NAME`.
   - **Compare the SHA-256 of the archive with its line in `SHA256SUMS`. If they differ, install nothing**: download once more, and if it happens again, stop and tell the player. Let the
     computer compare, not your eyes. Each of these says yes or no:
     - Linux: `sha256sum -c --ignore-missing SHA256SUMS`
     - Mac: `grep ARCHIVE SHA256SUMS | shasum -a 256 -c`
     - Windows, in PowerShell: `(Get-FileHash ARCHIVE).Hash -eq (Select-String ARCHIVE SHA256SUMS).Line.Split(' ')[0]`
     It proves that the file arrived whole. Where it comes from is the next line.
   - If `gh` is there and connected to an account, `gh attestation verify ARCHIVE --repo docteurzoidberg/fablecart` also proves that GitHub compiled it from the public sources: nothing written and the code 0 mean yes. If it says no,
     install nothing. Without `gh`, do not install it for this: say that only the fingerprint was checked.
   - Decompress it with `tar -xzf`, which Windows has too, and run the program of the folder `fablecart` that comes out: `fablecart setup` (`fablecart.exe setup` on Windows). A `warning` in its answer says that another archive is made for this processor: take that one. It copies itself to its
     place. Then remove the temporary folder.

   To compile: clone https://github.com/docteurzoidberg/fablecart at the tag of its latest version, in a folder outside of this repository, and run its `tools/build_here.sh`. It names everything that is
   missing, checks what it downloads, and runs `setup` at the end. It is long: run it in the background if you can. Its folder can be deleted afterwards: ask.
4. **The short command.** Ask: "Do you want to be able to type `fablecart` in your terminals?", and say what it changes, as written in the `next` of the last answer: a link on Linux and Mac, the PATH of
   their account on Windows. Only after a yes: `FABLECART setup --command`. On Linux and Mac, `next` may then ask for a line in the file of their shell: show it, ask again, then `FABLECART setup
   --path`. A no is a good answer: you do not need it.
5. **Prove that it works**: in `examples/rock-shooter`, `FABLECART test` must answer `"ok": true`.
6. Tell the player that it is ready, in two sentences, and ask what game they would like. Offer to let them play an example first: `FABLECART play` in its folder.

## Afterwards

| The player wants | Do |
|---|---|
| The latest version | `FABLECART update`, from the folder of this repository: it also gives the new functions to every game of `games/`, and tries each one again. Then tell what changed. Never do it without being asked |
| A newer guide and newer examples | `git pull` in this repository, then `FABLECART update`. Changes of the player outside of `games/` may stop it: show them, and ask |
| To check where the console comes from | Download again the archive of the installed version, `FABLECART --version`, from `https://github.com/docteurzoidberg/fablecart/releases/download/vVERSION/NAME`, in a temporary folder. Run `gh attestation verify NAME --repo docteurzoidberg/fablecart`: for an agent it writes nothing when the proof is right, and ends with the code 0. Without `gh` connected to an account, say that this proof cannot be checked, and offer the page https://cli.github.com. Then decompress it, and compare its folder `fablecart` with `versions/VERSION` in the folder of the console: they must hold the same files. Tell both results, and remove the temporary folder |
| To go back | `FABLECART use VERSION`: the answer of `update` gives the exact line in `back` |
| To remove versions | `FABLECART uninstall` lists them, with their size. Ask which ones, then `FABLECART uninstall VERSION...` |
| To remove everything | `FABLECART uninstall --all`. Their progress in the games stays; ask separately before you add `--data`, which erases it. The games of `games/` are never touched |
| No more short command | `FABLECART setup --no-command` |
| To write in Rust | Rust from https://rustup.rs, then `rustup target add wasm32-unknown-unknown`. Ask first. TypeScript needs nothing |

After an update, a game may have `guide` in its answer: its `AGENTS.md` is not the one of this version. Do what the answer says, and keep what was written for this game.

## When something fails

- "No such file" for `FABLECART`: it is not installed, or everything was removed. Install it.
- A download fails: try once more, then ask the player whether their network blocks GitHub.
- Windows or Mac says that the program is not known, or comes from an unidentified developer: it is not signed, which costs money every year. A download in a terminal should not show this
  message, a download with a browser does. Show the message to the player, and let them decide.
- "is damaged", from `update`: nothing was changed. Try once more. If it happens again, stop and tell the player: do not work around it.
- "already exists and is not ours": another program is named `fablecart`. Leave it, and do without the short command.
- A game that worked before an update fails now: read its error, correct the game, or go back with `use` if the player is in a hurry.
- Anything else: https://github.com/docteurzoidberg/fablecart/issues. Offer to write the message, and let the player send it.
