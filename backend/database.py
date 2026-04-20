from pymongo import MongoClient
import os
from datetime import datetime
import threading

import pandas as pd
from bson import ObjectId

class MongoManager:
    def __init__(self):
        self.client = None
        self.db = None
        self.configs = None
        self.datasets = None
        self.dataset_rows = None

        uri = os.getenv("MONGO_URI", "mongodb://localhost:27017/")
        try:
            # Keep startup resilient when MongoDB is not running locally.
            self.client = MongoClient(uri, serverSelectionTimeoutMS=1200)
            self.client.admin.command("ping")
            self.db = self.client['report_generator_db']
            self.configs = self.db['plantillas']
            self.datasets = self.db['datasets']
            self.dataset_rows = self.db['dataset_rows']

            # Helpful indexes for list/query operations.
            self.configs.create_index([('created_at', -1)])
            self.configs.create_index([('name', 1)])
            self.datasets.create_index([('created_at', -1)])
            self.datasets.create_index([('filename', 1)])
            self.dataset_rows.create_index([('dataset_id', 1), ('row_index', 1)])
        except Exception:
            self.client = None
            self.db = None
            self.configs = None
            self.datasets = None
            self.dataset_rows = None

    def disponible(self):
        return self.db is not None

    def guardar_plantilla(self, data):
        if not self.disponible():
            raise RuntimeError("MongoDB no disponible")
        payload = {
            **data,
            'created_at': data.get('created_at') or datetime.utcnow(),
            'updated_at': datetime.utcnow(),
        }
        inserted = self.configs.insert_one(payload)
        return str(inserted.inserted_id)

    def obtener_plantilla(self, nombre):
        if not self.disponible():
            raise RuntimeError("MongoDB no disponible")
        return self.configs.find_one({"nombre_config": nombre})

    def listar_plantillas(self, limit=50):
        if not self.disponible() or self.configs is None:
            raise RuntimeError("MongoDB no disponible")

        docs = self.configs.find({}).sort('created_at', -1).limit(limit)
        out = []
        for doc in docs:
            out.append({
                'id': str(doc.get('_id')),
                'name': doc.get('name') or doc.get('nombre_config') or 'Sin nombre',
                'description': doc.get('description', ''),
                'filename': doc.get('filename'),
                'source_dataset_id': str(doc.get('source_dataset_id')) if doc.get('source_dataset_id') else None,
                'analysis': doc.get('analysis', {}),
                'report': doc.get('report', {}),
                'visible_columns': doc.get('visible_columns', []),
                'version': doc.get('version', 1),
                'storage': 'mongo',
                'createdAt': doc.get('created_at').isoformat() if doc.get('created_at') else None,
                'updatedAt': doc.get('updated_at').isoformat() if doc.get('updated_at') else None,
            })
        return out

    def eliminar_plantilla(self, preset_id):
        if not self.disponible() or self.configs is None:
            raise RuntimeError("MongoDB no disponible")

        try:
            object_id = ObjectId(str(preset_id))
        except Exception as exc:
            raise ValueError("ID de preset invalido") from exc

        result = self.configs.delete_one({'_id': object_id})
        return result.deleted_count > 0

    def _safe_records(self, df):
        safe_df = df.astype(object).where(pd.notna(df), None)
        return safe_df.to_dict(orient='records')

    def _normalize_parent_id(self, parent_id):
        if not parent_id:
            return None
        try:
            return ObjectId(str(parent_id))
        except Exception:
            return str(parent_id)

    def _persist_dataset_rows(self, dataset_id, records):
        try:
            if records:
                batch = []
                for idx, row_data in enumerate(records):
                    batch.append({
                        'dataset_id': dataset_id,
                        'row_index': idx,
                        'data': row_data,
                    })
                    if len(batch) >= 1000:
                        self.dataset_rows.insert_many(batch)
                        batch = []
                if batch:
                    self.dataset_rows.insert_many(batch)

            self.datasets.update_one(
                {'_id': dataset_id},
                {'$set': {'row_storage_status': 'completed', 'stored_row_count': len(records)}}
            )
        except Exception as exc:
            self.datasets.update_one(
                {'_id': dataset_id},
                {'$set': {'row_storage_status': 'failed', 'row_storage_error': str(exc)}}
            )

    def guardar_dataset(self, filename, stage, df, profile=None, config=None, output_file=None, parent_id=None, async_rows=True):
        """Persist dataset metadata + rows in MongoDB.

        stage: upload | process | report
        parent_id: previous dataset document ID to preserve lineage.
        """
        if not self.disponible() or self.datasets is None or self.dataset_rows is None:
            return None

        dataset_doc = {
            'filename': filename,
            'stage': stage,
            'rows': int(len(df)),
            'columns': list(df.columns),
            'column_count': int(len(df.columns)),
            'created_at': datetime.utcnow(),
            'profile': profile or {},
            'config': config or {},
            'output_file': output_file,
            'parent_id': self._normalize_parent_id(parent_id),
            'row_storage_status': 'pending',
            'stored_row_count': 0,
        }
        inserted = self.datasets.insert_one(dataset_doc)
        dataset_id = inserted.inserted_id

        records = self._safe_records(df)

        if async_rows:
            worker = threading.Thread(
                target=self._persist_dataset_rows,
                args=(dataset_id, records),
                daemon=True,
            )
            worker.start()
        else:
            self._persist_dataset_rows(dataset_id, records)

        return str(dataset_id)

    def listar_datasets(self, limit=25):
        if not self.disponible() or self.datasets is None:
            raise RuntimeError("MongoDB no disponible")

        docs = self.datasets.find({}, {'profile': 0, 'config': 0}).sort('created_at', -1).limit(limit)
        out = []
        for d in docs:
            out.append({
                'id': str(d.get('_id')),
                'filename': d.get('filename'),
                'stage': d.get('stage'),
                'rows': d.get('rows', 0),
                'column_count': d.get('column_count', 0),
                'created_at': d.get('created_at').isoformat() if d.get('created_at') else None,
                'parent_id': str(d.get('parent_id')) if d.get('parent_id') else None,
                'output_file': d.get('output_file'),
                'row_storage_status': d.get('row_storage_status', 'unknown'),
                'stored_row_count': d.get('stored_row_count', 0),
            })
        return out