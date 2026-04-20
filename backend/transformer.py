import pandas as pd

class DataTransformer:
    def __init__(self, dataframe):
        self.df = dataframe.copy()

    def _next_available_column_name(self, base_name):
        """Return a non-conflicting column name by appending an incremental suffix."""
        if base_name not in self.df.columns:
            return base_name
        idx = 1
        while f"{base_name}_{idx}" in self.df.columns:
            idx += 1
        return f"{base_name}_{idx}"

    def _normalize_compare_value(self, value):
        if pd.isna(value):
            return None
        try:
            return float(value)
        except Exception:
            return str(value).strip().lower()

    def _row_condition_match(self, row, condition):
        col = condition.get('col')
        op = condition.get('op')
        val = condition.get('val')
        if col not in row.index or not op:
            return False

        current = row[col]
        if op == '==':
            return str(current) == str(val)
        if op == '!=':
            return str(current) != str(val)
        if op == 'contains':
            return str(val).lower() in str(current).lower()
        if op == 'in':
            values = val if isinstance(val, list) else [val]
            return str(current) in [str(item) for item in values]

        current_num = pd.to_numeric(pd.Series([current]), errors='coerce').iloc[0]
        compare_num = pd.to_numeric(pd.Series([val]), errors='coerce').iloc[0]
        if pd.isna(current_num) or pd.isna(compare_num):
            return False
        if op == '>':
            return current_num > compare_num
        if op == '<':
            return current_num < compare_num
        if op == '>=':
            return current_num >= compare_num
        if op == '<=':
            return current_num <= compare_num
        return False

    def _build_target_column(self, nueva_col, fallback_name):
        target_col = (nueva_col or fallback_name).strip()
        if not target_col:
            target_col = fallback_name
        return self._next_available_column_name(target_col)

    def _normalize_binary_token(self, value):
        if pd.isna(value):
            return ''
        return str(value).strip().lower()

    def _build_binary_mapping(self, col, mapeo=None, valores_si=None, valores_no=None):
        yes_tokens = {
            self._normalize_binary_token(value)
            for value in (valores_si or [])
            if self._normalize_binary_token(value)
        }
        no_tokens = {
            self._normalize_binary_token(value)
            for value in (valores_no or [])
            if self._normalize_binary_token(value)
        }

        if yes_tokens or no_tokens:
            mapping = {}
            unique_values = self.df[col].dropna().astype(object).unique().tolist()
            for raw_value in unique_values:
                token = self._normalize_binary_token(raw_value)
                if token in yes_tokens:
                    mapping[raw_value] = 1
                elif token in no_tokens:
                    mapping[raw_value] = 0
            return mapping

        return mapeo if isinstance(mapeo, dict) else {}

    def aplicar_filtros(self, filtros):
        """
        filtros: list de dicts [{"col": "edad", "op": ">", "val": 18}]
        """
        for f in filtros:
            if 'col' not in f or 'op' not in f or 'val' not in f:
                continue
            col, op, val = f['col'], f['op'], f['val']
            if col not in self.df.columns:
                continue

            series = self.df[col]
            if op == '==':
                self.df = self.df[series.astype(str) == str(val)]
            elif op == '!=':
                self.df = self.df[series.astype(str) != str(val)]
            elif op in {'>', '<', '>=', '<='}:
                numeric_series = pd.to_numeric(series, errors='coerce')
                numeric_val = pd.to_numeric(pd.Series([val]), errors='coerce').iloc[0]
                if pd.isna(numeric_val):
                    continue
                if op == '>':
                    self.df = self.df[numeric_series > numeric_val]
                elif op == '<':
                    self.df = self.df[numeric_series < numeric_val]
                elif op == '>=':
                    self.df = self.df[numeric_series >= numeric_val]
                elif op == '<=':
                    self.df = self.df[numeric_series <= numeric_val]
            elif op == 'in':
                values = val if isinstance(val, list) else [val]
                values = [str(v).strip() for v in values if str(v).strip()]
                self.df = self.df[series.astype(str).isin(values)]
            elif op == 'contains':
                self.df = self.df[series.astype(str).str.contains(str(val), case=False, na=False)]
        return self

    def binarizar(self, col, mapeo=None, valores_si=None, valores_no=None):
        """
        mapeo: dict {"Si": 1, "No": 0}
        """
        if col not in self.df.columns:
            return self
        mapping = self._build_binary_mapping(col, mapeo=mapeo, valores_si=valores_si, valores_no=valores_no)
        if not mapping:
            return self
        self.df[col] = self.df[col].map(mapping)
        return self

    def binarizar_nueva_columna(self, col, nueva_col, mapeo=None, valores_si=None, valores_no=None):
        """
        Crea una columna nueva binarizada basada en una columna existente.
        mapeo: dict {"Si": 1, "No": 0}
        """
        if col not in self.df.columns:
            return self

        mapping = self._build_binary_mapping(col, mapeo=mapeo, valores_si=valores_si, valores_no=valores_no)
        if not mapping:
            return self

        target_col = (nueva_col or f"{col}_bin").strip()
        if not target_col:
            target_col = f"{col}_bin"
        target_col = self._next_available_column_name(target_col)

        self.df[target_col] = self.df[col].map(mapping)
        return self

    def recodificar(self, col, cambios):
        """
        cambios: dict {"U": "Urbano", "R": "Rural"}
        """
        if col not in self.df.columns or not isinstance(cambios, dict):
            return self
        self.df[col] = self.df[col].replace(cambios)
        return self

    def calcular_nueva_columna(self, col, nueva_col, operacion='multiplicar', valor=1, decimales=None):
        """Create a numeric derived column from an existing numeric column."""
        if col not in self.df.columns:
            return self

        numeric_series = pd.to_numeric(self.df[col], errors='coerce')
        if numeric_series.notna().sum() == 0:
            return self

        target_col = self._build_target_column(nueva_col, f"{col}_{operacion}")

        try:
            numeric_value = float(valor)
        except Exception:
            numeric_value = 1.0

        if operacion == 'sumar':
            result = numeric_series + numeric_value
        elif operacion == 'restar':
            result = numeric_series - numeric_value
        elif operacion == 'dividir':
            if numeric_value == 0:
                return self
            result = numeric_series / numeric_value
        else:
            result = numeric_series * numeric_value

        if decimales not in (None, ''):
            try:
                result = result.round(int(decimales))
            except Exception:
                pass

        self.df[target_col] = result
        return self

    def derivar_texto(self, col, nueva_col, operacion='upper'):
        """Create a derived text column from an existing column."""
        if col not in self.df.columns:
            return self

        target_col = self._build_target_column(nueva_col, f"{col}_{operacion}")

        series = self.df[col].astype('string')
        if operacion == 'lower':
            result = series.str.lower()
        elif operacion == 'title':
            result = series.str.title()
        elif operacion == 'trim':
            result = series.str.strip()
        elif operacion == 'length':
            result = series.str.len()
        else:
            result = series.str.upper()

        self.df[target_col] = result
        return self

    def concatenar_columnas(self, col, col2, nueva_col, separador=' '):
        """Create a derived text column by concatenating two existing columns."""
        if col not in self.df.columns or col2 not in self.df.columns:
            return self

        target_col = self._build_target_column(nueva_col, f"{col}_{col2}")

        left = self.df[col].astype(object).where(pd.notna(self.df[col]), '').astype(str)
        right = self.df[col2].astype(object).where(pd.notna(self.df[col2]), '').astype(str)
        sep = '' if separador is None else str(separador)

        self.df[target_col] = (left + sep + right).str.strip()
        return self

    def imputar_nulos(self, col, estrategia='media', valor_relleno=None, nueva_col=None):
        """Impute missing values in a column, optionally creating a derived column."""
        if col not in self.df.columns:
            return self

        series = self.df[col]
        target_col = col if not nueva_col else self._build_target_column(nueva_col, f"{col}_imputado")

        if estrategia == 'moda':
            mode_values = series.mode(dropna=True)
            fill_value = mode_values.iloc[0] if not mode_values.empty else valor_relleno
        elif estrategia == 'mediana':
            numeric_series = pd.to_numeric(series, errors='coerce')
            fill_value = numeric_series.median()
        elif estrategia == 'constante':
            fill_value = valor_relleno
        else:
            numeric_series = pd.to_numeric(series, errors='coerce')
            fill_value = numeric_series.mean()

        filled = series.fillna(fill_value)
        self.df[target_col] = filled
        return self

    def escalar_columna(self, col, nueva_col, metodo='minmax', decimales=None):
        """Scale a numeric column into a new derived feature."""
        if col not in self.df.columns:
            return self

        numeric_series = pd.to_numeric(self.df[col], errors='coerce')
        if numeric_series.notna().sum() == 0:
            return self

        target_col = self._build_target_column(nueva_col, f"{col}_{metodo}")
        if metodo == 'zscore':
            std = numeric_series.std()
            result = (numeric_series - numeric_series.mean()) / std if std not in (0, None) and pd.notna(std) else numeric_series * 0
        elif metodo == 'robust':
            q1 = numeric_series.quantile(0.25)
            q3 = numeric_series.quantile(0.75)
            iqr = q3 - q1
            result = (numeric_series - numeric_series.median()) / iqr if pd.notna(iqr) and iqr != 0 else numeric_series * 0
        else:
            min_value = numeric_series.min()
            max_value = numeric_series.max()
            span = max_value - min_value
            result = (numeric_series - min_value) / span if pd.notna(span) and span != 0 else numeric_series * 0

        if decimales not in (None, ''):
            try:
                result = result.round(int(decimales))
            except Exception:
                pass

        self.df[target_col] = result
        return self

    def operar_entre_columnas(self, col, col2, nueva_col, operacion='sumar', decimales=None):
        """Create a new numeric column from two source columns."""
        if col not in self.df.columns or col2 not in self.df.columns:
            return self

        left = pd.to_numeric(self.df[col], errors='coerce')
        right = pd.to_numeric(self.df[col2], errors='coerce')
        if left.notna().sum() == 0 and right.notna().sum() == 0:
            return self

        target_col = self._build_target_column(nueva_col, f"{col}_{operacion}_{col2}")
        if operacion == 'restar':
            result = left - right
        elif operacion == 'multiplicar':
            result = left * right
        elif operacion == 'dividir':
            safe_right = right.replace({0: pd.NA})
            result = left / safe_right
        else:
            result = left + right

        if decimales not in (None, ''):
            try:
                result = result.round(int(decimales))
            except Exception:
                pass

        self.df[target_col] = result
        return self

    def derivar_fecha(self, col, nueva_col, operacion='year'):
        """Create a new feature from a date-like column."""
        if col not in self.df.columns:
            return self

        parsed = pd.to_datetime(self.df[col], errors='coerce')
        if parsed.notna().sum() == 0:
            return self

        target_col = self._build_target_column(nueva_col, f"{col}_{operacion}")
        if operacion == 'month':
            result = parsed.dt.month
        elif operacion == 'day':
            result = parsed.dt.day
        elif operacion == 'quarter':
            result = parsed.dt.quarter
        elif operacion == 'weekday':
            result = parsed.dt.day_name()
        elif operacion == 'week':
            result = parsed.dt.isocalendar().week.astype('Int64')
        else:
            result = parsed.dt.year

        self.df[target_col] = result
        return self

    def crear_indicador_compuesto(
        self,
        source_columns,
        nueva_col,
        match_mode='all_equal',
        compare_value=1,
        true_value=1,
        false_value=0,
        min_matches=None,
    ):
        """Create a new indicator column based on multiple source columns."""
        valid_columns = [column for column in (source_columns or []) if column in self.df.columns]
        if not valid_columns:
            return self

        target_col = (nueva_col or 'indicador_compuesto').strip()
        if not target_col:
            target_col = 'indicador_compuesto'
        target_col = self._next_available_column_name(target_col)

        compare_target = self._normalize_compare_value(compare_value)

        def evaluate_row(row):
            matches = 0
            for column in valid_columns:
                current_value = self._normalize_compare_value(row[column])
                if current_value == compare_target:
                    matches += 1

            if match_mode == 'any_equal':
                return true_value if matches > 0 else false_value
            if match_mode == 'at_least_n':
                try:
                    threshold = int(min_matches)
                except Exception:
                    threshold = len(valid_columns)
                return true_value if matches >= max(1, threshold) else false_value
            return true_value if matches == len(valid_columns) else false_value

        self.df[target_col] = self.df[valid_columns].apply(evaluate_row, axis=1)
        return self

    def crear_columna_condicional(self, conditions, nueva_col, true_value=1, false_value=0, logic='all'):
        """Create a derived column using multiple row-level conditions."""
        valid_conditions = [condition for condition in (conditions or []) if isinstance(condition, dict)]
        if not valid_conditions:
            return self

        target_col = self._build_target_column(nueva_col, 'columna_condicional')

        def evaluate_row(row):
            matches = [self._row_condition_match(row, condition) for condition in valid_conditions]
            passed = any(matches) if logic == 'any' else all(matches)
            return true_value if passed else false_value

        self.df[target_col] = self.df.apply(evaluate_row, axis=1)
        return self

    def corregir_outliers(self, col, metodo='clip'):
        """
        Detecta outliers en una columna numérica usando el método IQR (Q1 - 1.5*IQR, Q3 + 1.5*IQR)
        y los corrige según la estrategia indicada:
          - 'clip'    : reemplaza por el límite inferior/superior del IQR
          - 'mediana' : reemplaza por la mediana de la columna
          - 'media'   : reemplaza por la media de la columna
          - 'eliminar': elimina las filas que contienen outliers
        """
        if col not in self.df.columns:
            return self

        series = pd.to_numeric(self.df[col], errors='coerce')
        q1 = series.quantile(0.25)
        q3 = series.quantile(0.75)
        iqr = q3 - q1

        if iqr == 0:
            return self  # sin dispersión, nada que hacer

        lower = q1 - 1.5 * iqr
        upper = q3 + 1.5 * iqr
        is_outlier = (series < lower) | (series > upper)

        if metodo == 'clip':
            self.df[col] = series.clip(lower=lower, upper=upper)
        elif metodo == 'mediana':
            median_val = series[~is_outlier].median()
            self.df[col] = series.where(~is_outlier, other=median_val)
        elif metodo == 'media':
            mean_val = series[~is_outlier].mean()
            self.df[col] = series.where(~is_outlier, other=mean_val)
        elif metodo == 'eliminar':
            self.df = self.df[~is_outlier]

        return self

    def obtener_resultado(self):
        return self.df