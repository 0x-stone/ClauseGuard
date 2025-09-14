from pydantic import BaseModel, Field, field_validator
from typing import List, Literal, Dict, Any
import json
import re
import unicodedata


class TCSchema(BaseModel):
    links:Dict

class Issue(BaseModel):
    type: str = Field(..., description="The type of privacy red flag found")
    quote: str = Field(..., description="The exact quote from the chunk that triggered the flag")
    explanation: str = Field(..., description="Plain language explanation of why it's a red flag")
    severity:Literal["low", "moderate", "high"] = Field(..., description='Severity level of the issue: "low", "moderate", or "high"')

class FlagPolicySchema(BaseModel):
    flags_found: bool = Field(..., description="Whether any red flags were found")
    issues: List[Issue] = Field(..., description="List of issues if any were found")

class RiskSummarySchema(BaseModel):
    risk_level: Literal["low", "moderate", "high"] = Field(..., description="Risk level: low, moderate, or high")
    summary: str = Field(..., description="1–2 sentence explanation of why this risk level was assigned")
    top_issues: List[str] = Field(..., description="Top 3 issue types contributing to the risk score")

def clean_json_string(text: str) -> str:
    """Clean JSON string with minimal, safe transformations."""
    text = unicodedata.normalize("NFKC", text)
    text = "".join(c for c in text if unicodedata.category(c)[0] != "C")
    text = re.sub(r"\s+", " ", text).strip()
    return text


def safe_json_parse(json_str: str) -> Dict[str, Any]:
    """
    Safely parse a JSON string, with robust error handling for common issues
    like invalid backslash escapes.
    """
    try:
        # First, try to parse the string as is.
        return json.loads(json_str)
    except json.JSONDecodeError as e:
        # If parsing fails due to an invalid escape, fix it and retry.
        if "Invalid \\escape" in str(e):
            try:
                # Use a negative lookahead to find `\` that is NOT followed by a valid escape char.
                # Valid escapes: \", \\, \/, \b, \f, \n, \r, \t, \uXXXX
                fixed_str = re.sub(r'\\(?!["\\/bfnrtu])', r'\\\\', json_str)
                return json.loads(fixed_str)
            except json.JSONDecodeError as e2:
                 # If it still fails, raise the error with the fixed string for debugging.
                 raise ValueError(f"Cannot parse JSON even after fixing escapes: {e2}") from e2
        else:
            # For other JSON errors, try the original broader cleaning function.
            try:
                cleaned = clean_json_string(json_str)
                return json.loads(cleaned)
            except json.JSONDecodeError as e3:
                raise ValueError(f"Cannot parse JSON after general cleaning: {e3}") from e3


class CleanedRiskSummarySchema(BaseModel):
    overall_risk_level: Literal["low", "moderate", "high"] = Field(
        ...,
        description="Risk level: low, moderate, or high"
    )
    summary: str = Field(
        ...,
        description="1–2 sentence explanation of why this risk level was assigned"
    )
    top_issues: List[str] = Field(
        default_factory=list,
        description="Top issue types contributing to the risk score"
    )
    cleaned_grouped_issues: Dict[str, List[Issue]] = Field(
        default_factory=dict,
        description="Dictionary of cleaned issues grouped by type"
    )

    @field_validator("cleaned_grouped_issues", mode="before")
    @classmethod
    def validate_grouped_issues(cls, v):
        """Validate and convert grouped issues."""
        if isinstance(v, str):
            # Use the new, more robust parsing function
            v = safe_json_parse(v)

        if not isinstance(v, dict):
            return {}

        # Convert to proper structure
        result = {}
        for key, issues_list in v.items():
            if not isinstance(issues_list, list):
                continue

            validated_issues = []
            for issue_data in issues_list:
                try:
                    if isinstance(issue_data, dict):
                        issue_data = {
                            'type': str(issue_data.get('type', '')),
                            'quote': str(issue_data.get('quote', '')),
                            'explanation': str(issue_data.get('explanation', '')),
                            'severity': issue_data.get('severity', 'low')
                        }
                        if issue_data['severity'] not in ['low', 'moderate', 'high']:
                            issue_data['severity'] = 'low'
                        validated_issues.append(Issue(**issue_data))
                    elif isinstance(issue_data, Issue):
                        validated_issues.append(issue_data)
                except Exception:
                    continue

            if validated_issues:  # Only add non-empty lists
                result[key] = validated_issues

        return result