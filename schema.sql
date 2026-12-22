-- Optional PostgreSQL read model. The contract remains authoritative.
CREATE TABLE batch (
 chain_id bigint NOT NULL, contract_address text NOT NULL, batch_id varchar(32) NOT NULL,
 cid text NOT NULL, metadata_hash char(66) NOT NULL, metadata jsonb,
 original_json text, PRIMARY KEY(chain_id,contract_address,batch_id)
);
CREATE TABLE batch_event (
 chain_id bigint NOT NULL, contract_address text NOT NULL, batch_id varchar(32) NOT NULL,
 tx_hash char(66) NOT NULL, log_index integer NOT NULL, block_number bigint NOT NULL,
 actor text NOT NULL, action text NOT NULL, payload jsonb, recorded_at timestamptz NOT NULL,
 PRIMARY KEY(chain_id,tx_hash,log_index),
 FOREIGN KEY(chain_id,contract_address,batch_id) REFERENCES batch
);
