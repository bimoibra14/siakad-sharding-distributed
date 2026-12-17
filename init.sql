-- Tabel Replikasi (ada di setiap shard)
CREATE TABLE IF NOT EXISTS mata_kuliah (
    id INT PRIMARY KEY,
    kode VARCHAR(16) UNIQUE NOT NULL,
    nama VARCHAR(120) NOT NULL,
    sks INT NOT NULL,
    kuota INT NOT NULL DEFAULT 40,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabel Sharded berdasarkan mahasiswa_id % SHARD_COUNT
CREATE TABLE IF NOT EXISTS mahasiswa (
    id INT PRIMARY KEY,
    nim VARCHAR(20) UNIQUE NOT NULL,
    nama VARCHAR(120) NOT NULL,
    prodi VARCHAR(80) NOT NULL,
    angkatan INT NOT NULL,
    ipk NUMERIC(3,2) NOT NULL DEFAULT 0.00,
    sks_lulus INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS krs (
    id SERIAL PRIMARY KEY,
    mahasiswa_id INT NOT NULL REFERENCES mahasiswa(id) ON DELETE CASCADE,
    mata_kuliah_id INT NOT NULL,
    semester VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'AKTIF',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS saga_log (
    tx_id VARCHAR(64) PRIMARY KEY,
    tx_type VARCHAR(40) NOT NULL,
    source_shard INT,
    target_shard INT,
    payload JSONB,
    status VARCHAR(20) NOT NULL,
    error_message TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_krs_mahasiswa_id ON krs(mahasiswa_id);
CREATE INDEX IF NOT EXISTS idx_mahasiswa_prodi ON mahasiswa(prodi);
