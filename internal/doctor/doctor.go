package doctor

import (
	"fmt"
	"os"
	"os/exec"
	"runtime"
	"strings"
)

type tool struct {
	name string
	bin  string
	args []string
}

func Run() {
	fmt.Printf("Platform : %s/%s\n", runtime.GOOS, runtime.GOARCH)
	if isTermux() {
		fmt.Println("Env      : Termux detected (Android)")
	} else if os.Getenv("CHROMEOS") != "" {
		fmt.Println("Env      : ChromeOS detected")
	}

	tools := []tool{
		{name: "Go", bin: "go", args: []string{"version"}},
		{name: "Rust", bin: "cargo", args: []string{"--version"}},
		{name: "Node.js", bin: "node", args: []string{"-v"}},
		{name: "Bun", bin: "bun", args: []string{"-v"}},
		{name: "PHP", bin: "php", args: []string{"-v"}},
		{name: "Python", bin: "python3", args: []string{"--version"}},
	}

	fmt.Println("\nToolchains:")
	for _, t := range tools {
		path, err := exec.LookPath(t.bin)
		if err != nil {
			fmt.Printf("  [ ] %-10s not installed\n", t.name)
			continue
		}
		out, err := exec.Command(path, t.args...).Output()
		ver := "installed"
		if err == nil {
			line := strings.Split(strings.TrimSpace(string(out)), "\n")[0]
			ver = line
		}
		fmt.Printf("  [x] %-10s %s\n", t.name, ver)
	}
}

func isTermux() bool {
	return strings.Contains(os.Getenv("PREFIX"), "com.termux") || os.Getenv("TERMUX_VERSION") != ""
}
