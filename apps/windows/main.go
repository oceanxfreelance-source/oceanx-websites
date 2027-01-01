// OceanX Admin for Windows: the live super admin in a window of its own, drawn by the Microsoft Edge engine that is part of Windows.
package main

import (
	"os"
	"path/filepath"
	"runtime"
	"unsafe"

	"github.com/jchv/go-webview2"
	"golang.org/x/sys/windows"
)

const (
	title = "OceanX Admin"
	start = "https://oceanx-websites.vercel.app/admin/dashboard"
)

var (
	user32      = windows.NewLazySystemDLL("user32.dll")
	findWindow  = user32.NewProc("FindWindowW")
	showWindow  = user32.NewProc("ShowWindow")
	toFront     = user32.NewProc("SetForegroundWindow")
	isMinimized = user32.NewProc("IsIconic")
)

func text(s string) *uint16 { p, _ := windows.UTF16PtrFromString(s); return p }

func main() {
	runtime.LockOSThread()

	// A second start brings the open window to the front.
	if _, err := windows.CreateMutex(nil, false, text("OceanXAdminRunning")); err == windows.ERROR_ALREADY_EXISTS {
		if w, _, _ := findWindow.Call(0, uintptr(unsafe.Pointer(text(title)))); w != 0 {
			if min, _, _ := isMinimized.Call(w); min != 0 {
				showWindow.Call(w, windows.SW_RESTORE)
			}
			toFront.Call(w)
		}
		return
	}

	// The sign-in is kept here, in the person's own Windows profile.
	data := filepath.Join(os.Getenv("LOCALAPPDATA"), title)
	w := webview2.NewWithOptions(webview2.WebViewOptions{
		AutoFocus:     true,
		DataPath:      data,
		WindowOptions: webview2.WindowOptions{Title: title, Width: 1320, Height: 860, IconId: 1, Center: true},
	})
	if w == nil {
		const yes = 6
		message := "OceanX Admin needs Microsoft Edge WebView2, which is missing on this PC. Open the free Microsoft download page?"
		if answer, _ := windows.MessageBox(0, text(message), text(title), windows.MB_YESNO|windows.MB_ICONINFORMATION); answer == yes {
			windows.ShellExecute(0, text("open"), text("https://go.microsoft.com/fwlink/p/?LinkId=2124703"), nil, nil, windows.SW_SHOWNORMAL)
		}
		return
	}
	defer w.Destroy()
	w.SetSize(480, 600, webview2.HintMin)
	w.Navigate(start)
	w.Run()
}
