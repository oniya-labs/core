use std::io::{Read, Write};
use std::net::TcpListener;

fn main() {
    let port = std::env::var("PORT").unwrap_or_else(|_| "4002".to_string());
    let addr = format!("127.0.0.1:{port}");
    let listener = TcpListener::bind(&addr).expect("bind failed");
    println!("{{NAME}} Rust API listening on http://{addr}");

    for stream in listener.incoming().flatten() {
        let mut s = stream;
        let mut buf = [0u8; 1024];
        let _ = s.read(&mut buf);
        let body = r#"{"status":"ok","service":"{{NAME}}-rust-api"}"#;
        let resp = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            body.len(),
            body
        );
        let _ = s.write_all(resp.as_bytes());
    }
}
