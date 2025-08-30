// Global state management
let analysisData = {
    responses: [],
    sentiment: {
        positive: 0,
        neutral: 0,
        negative: 0
    },
    nps: {
        score: 0,
        promoters: 0,
        passives: 0,
        detractors: 0
    },
    keywords: [],
    processed: false
};

// VADER-like sentiment lexicon (simplified)
const sentimentLexicon = {
    // Positive words
    'amazing': 2.5, 'excellent': 2.5, 'fantastic': 2.5, 'outstanding': 2.5, 'wonderful': 2.0,
    'great': 2.0, 'good': 1.5, 'nice': 1.5, 'awesome': 2.0, 'brilliant': 2.0, 'perfect': 2.5,
    'love': 2.0, 'loved': 2.0, 'enjoy': 1.5, 'enjoyed': 1.5, 'helpful': 1.5, 'useful': 1.5,
    'informative': 1.5, 'engaging': 1.5, 'interactive': 1.5, 'recommend': 2.0, 'impressed': 2.0,
    
    // Negative words
    'terrible': -2.5, 'awful': -2.5, 'horrible': -2.5, 'worst': -2.5, 'hate': -2.5,
    'bad': -2.0, 'poor': -2.0, 'disappointing': -2.0, 'disappointed': -2.0, 'boring': -1.5,
    'confusing': -1.5, 'waste': -2.0, 'useless': -2.0, 'unprepared': -1.5, 'disorganized': -1.5,
    'crowded': -1.0, 'late': -1.0, 'rushed': -1.0, 'outdated': -1.5,
    
    // Neutral/contextual words
    'okay': 0.5, 'fine': 0.5, 'average': 0.0, 'decent': 0.5, 'manageable': 0.5
};

// Stop words to exclude from keyword analysis
const stopWords = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
    'from', 'up', 'about', 'into', 'through', 'during', 'before', 'after', 'above', 'below',
    'to', 'from', 'in', 'out', 'on', 'off', 'over', 'under', 'again', 'further', 'then', 'once',
    'was', 'were', 'been', 'be', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would',
    'could', 'should', 'may', 'might', 'must', 'shall', 'can', 'is', 'am', 'are', 'this', 'that',
    'these', 'those', 'i', 'me', 'my', 'myself', 'we', 'our', 'ours', 'ourselves', 'you', 'your',
    'yours', 'yourself', 'yourselves', 'he', 'him', 'his', 'himself', 'she', 'her', 'hers',
    'herself', 'it', 'its', 'itself', 'they', 'them', 'their', 'theirs', 'themselves'
]);

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initializeEventListeners();
    showSection('upload');
});

// Event Listeners
function initializeEventListeners() {
    // Navigation
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            const section = e.target.dataset.section;
            if (section === 'upload' || analysisData.processed) {
                showSection(section);
            } else {
                showNoDataMessage();
            }
        });
    });

    // File uploads
    const csvFileInput = document.getElementById('csvFile');
    const excelFileInput = document.getElementById('excelFile');
    
    if (csvFileInput) setupFileUpload(csvFileInput, 'csv');
    if (excelFileInput) setupFileUpload(excelFileInput, 'excel');

    // Analyze button
    const analyzeBtn = document.getElementById('analyzeBtn');
    if (analyzeBtn) {
        analyzeBtn.addEventListener('click', handleAnalyze);
    }

    // Export buttons
    const exportSummaryBtn = document.getElementById('exportSummary');
    const exportCSVBtn = document.getElementById('exportCSV');
    const exportChartsBtn = document.getElementById('exportCharts');
    
    if (exportSummaryBtn) exportSummaryBtn.addEventListener('click', exportSummary);
    if (exportCSVBtn) exportCSVBtn.addEventListener('click', exportCSV);
    if (exportChartsBtn) exportChartsBtn.addEventListener('click', exportCharts);
}

// File upload setup
function setupFileUpload(input, type) {
    const dropZone = input.closest('.file-drop-zone');
    if (!dropZone) return;
    
    input.addEventListener('change', (e) => {
        handleFileSelect(e.target.files[0], type, dropZone);
    });

    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('dragover');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        const file = e.dataTransfer.files[0];
        handleFileSelect(file, type, dropZone);
    });

    dropZone.addEventListener('click', () => {
        input.click();
    });
}

// Handle file selection
function handleFileSelect(file, type, dropZone) {
    if (!file) return;

    const validTypes = type === 'csv' ? ['.csv'] : ['.xlsx', '.xls'];
    const fileExtension = '.' + file.name.split('.').pop().toLowerCase();
    
    if (!validTypes.includes(fileExtension)) {
        alert(`Please select a valid ${type.toUpperCase()} file.`);
        return;
    }

    dropZone.classList.add('file-selected');
    const dropText = dropZone.querySelector('.drop-text');
    if (dropText) {
        dropText.textContent = `Selected: ${file.name}`;
    }
    
    // Clear other inputs
    const csvFileInput = document.getElementById('csvFile');
    const excelFileInput = document.getElementById('excelFile');
    const rawTextInput = document.getElementById('rawText');
    
    if (type === 'csv') {
        if (excelFileInput) excelFileInput.value = '';
        if (rawTextInput) rawTextInput.value = '';
        const excelDropZone = document.querySelector('[data-type="excel"]');
        if (excelDropZone) excelDropZone.classList.remove('file-selected');
    } else {
        if (csvFileInput) csvFileInput.value = '';
        if (rawTextInput) rawTextInput.value = '';
        const csvDropZone = document.querySelector('[data-type="csv"]');
        if (csvDropZone) csvDropZone.classList.remove('file-selected');
    }
}

// Navigation
function showSection(sectionId) {
    // Update navigation
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        link.classList.remove('active');
        if (link.dataset.section === sectionId) {
            link.classList.add('active');
        }
    });

    // Update sections
    const sections = document.querySelectorAll('.section');
    sections.forEach(section => {
        section.classList.remove('active');
        section.classList.add('hidden');
        if (section.id === sectionId) {
            section.classList.add('active');
            section.classList.remove('hidden');
        }
    });

    // Hide no data message
    const noDataMessage = document.getElementById('noDataMessage');
    if (noDataMessage) {
        noDataMessage.classList.add('hidden');
    }
}

function showNoDataMessage() {
    const noDataMessage = document.getElementById('noDataMessage');
    if (noDataMessage) {
        noDataMessage.classList.remove('hidden');
    }
}

// Analysis handling
async function handleAnalyze() {
    const analyzeBtn = document.getElementById('analyzeBtn');
    const btnText = analyzeBtn.querySelector('.btn-text');
    const spinner = analyzeBtn.querySelector('.loading-spinner');
    
    // Show loading state
    if (btnText) btnText.textContent = 'Analyzing...';
    if (spinner) spinner.classList.remove('hidden');
    analyzeBtn.disabled = true;

    try {
        const data = await collectInputData();
        
        if (!data || data.length === 0) {
            alert('Please provide feedback data to analyze.');
            return;
        }

        // Perform analysis
        const processedData = await performAnalysis(data);
        
        // Update global state
        analysisData = processedData;
        analysisData.processed = true;

        // Update UI
        updateDashboard();
        updateAnalytics();

        // Show success and navigate to dashboard
        setTimeout(() => {
            showSection('dashboard');
        }, 1000);

    } catch (error) {
        console.error('Analysis error:', error);
        alert('Error analyzing feedback. Please check your data and try again.');
    } finally {
        // Reset button
        if (btnText) btnText.textContent = 'Analyze Feedback';
        if (spinner) spinner.classList.add('hidden');
        analyzeBtn.disabled = false;
    }
}

// Collect input data from various sources
async function collectInputData() {
    let data = [];

    const csvFileInput = document.getElementById('csvFile');
    const excelFileInput = document.getElementById('excelFile');
    const rawTextInput = document.getElementById('rawText');

    // Check CSV file
    if (csvFileInput && csvFileInput.files.length > 0) {
        data = await parseCSVFile(csvFileInput.files[0]);
    }
    // Check Excel file
    else if (excelFileInput && excelFileInput.files.length > 0) {
        data = await parseExcelFile(excelFileInput.files[0]);
    }
    // Check raw text
    else if (rawTextInput && rawTextInput.value.trim()) {
        data = rawTextInput.value.trim().split('\n').filter(line => line.trim());
    }

    return data;
}

// Parse CSV file
function parseCSVFile(file) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const csv = e.target.result;
            const lines = csv.split('\n');
            if (lines.length < 2) {
                resolve([]);
                return;
            }
            
            const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
            
            // Find feedback column
            const feedbackCol = headers.findIndex(h => 
                h.includes('feedback') || h.includes('response') || 
                h.includes('comment') || h.includes('text')
            );
            
            const colIndex = feedbackCol === -1 ? 0 : feedbackCol;
            const results = lines.slice(1)
                .map(line => line.split(',')[colIndex])
                .filter(text => text && text.trim());
            
            resolve(results);
        };
        reader.readAsText(file);
    });
}

// Parse Excel file
function parseExcelFile(file) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
                const jsonData = XLSX.utils.sheet_to_json(firstSheet, { header: 1 });
                
                if (jsonData.length < 2) {
                    resolve([]);
                    return;
                }
                
                const headers = jsonData[0].map(h => h.toString().toLowerCase());
                const feedbackCol = headers.findIndex(h => 
                    h.includes('feedback') || h.includes('response') || 
                    h.includes('comment') || h.includes('text')
                );
                
                const colIndex = feedbackCol === -1 ? 0 : feedbackCol;
                const results = jsonData.slice(1)
                    .map(row => row[colIndex])
                    .filter(text => text && text.toString().trim());
                
                resolve(results);
            } catch (error) {
                console.error('Excel parsing error:', error);
                resolve([]);
            }
        };
        reader.readAsArrayBuffer(file);
    });
}

// Perform sentiment analysis and other calculations
async function performAnalysis(responses) {
    const processedResponses = responses.map(text => {
        const sentiment = analyzeSentiment(text);
        const npsScore = convertToNPS(sentiment);
        const classification = classifySentiment(sentiment);
        const npsCategory = classifyNPS(npsScore);
        
        return {
            text: text.toString(),
            sentimentScore: sentiment,
            classification: classification,
            npsScore: npsScore,
            npsCategory: npsCategory
        };
    });

    // Calculate aggregate metrics
    const sentimentCounts = processedResponses.reduce((acc, resp) => {
        acc[resp.classification]++;
        return acc;
    }, { positive: 0, neutral: 0, negative: 0 });

    const npsCategories = processedResponses.reduce((acc, resp) => {
        acc[resp.npsCategory]++;
        return acc;
    }, { promoters: 0, passives: 0, detractors: 0 });

    const totalResponses = processedResponses.length;
    const npsScore = Math.round(((npsCategories.promoters / totalResponses) - (npsCategories.detractors / totalResponses)) * 100);

    // Extract keywords
    const keywords = extractKeywords(responses);

    return {
        responses: processedResponses,
        sentiment: {
            positive: Math.round((sentimentCounts.positive / totalResponses) * 100),
            neutral: Math.round((sentimentCounts.neutral / totalResponses) * 100),
            negative: Math.round((sentimentCounts.negative / totalResponses) * 100)
        },
        nps: {
            score: npsScore,
            promoters: Math.round((npsCategories.promoters / totalResponses) * 100),
            passives: Math.round((npsCategories.passives / totalResponses) * 100),
            detractors: Math.round((npsCategories.detractors / totalResponses) * 100)
        },
        keywords: keywords,
        totalResponses: totalResponses,
        processed: true
    };
}

// VADER-like sentiment analysis
function analyzeSentiment(text) {
    const words = text.toLowerCase().match(/\b\w+\b/g) || [];
    let score = 0;
    let wordCount = 0;

    words.forEach(word => {
        if (sentimentLexicon.hasOwnProperty(word)) {
            score += sentimentLexicon[word];
            wordCount++;
        }
    });

    // Normalize score
    if (wordCount === 0) return 0;
    
    let normalizedScore = score / Math.sqrt(wordCount);
    
    // Apply basic punctuation and capitalization rules
    if (text.includes('!!!')) normalizedScore *= 1.3;
    else if (text.includes('!!')) normalizedScore *= 1.2;
    else if (text.includes('!')) normalizedScore *= 1.1;
    
    if (text === text.toUpperCase() && text.length > 3) {
        normalizedScore *= 1.2;
    }

    // Clamp between -1 and 1
    return Math.max(-1, Math.min(1, normalizedScore));
}

function classifySentiment(score) {
    if (score > 0.1) return 'positive';
    if (score < -0.1) return 'negative';
    return 'neutral';
}

function convertToNPS(sentimentScore) {
    // Convert sentiment score (-1 to 1) to NPS scale (1 to 10)
    return Math.round(((sentimentScore + 1) / 2) * 9 + 1);
}

function classifyNPS(npsScore) {
    if (npsScore >= 9) return 'promoters';
    if (npsScore >= 7) return 'passives';
    return 'detractors';
}

// Extract keywords
function extractKeywords(responses) {
    const wordFreq = {};
    
    responses.forEach(response => {
        const words = response.toLowerCase().match(/\b\w+\b/g) || [];
        words.forEach(word => {
            if (word.length > 3 && !stopWords.has(word)) {
                wordFreq[word] = (wordFreq[word] || 0) + 1;
            }
        });
    });

    return Object.entries(wordFreq)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15)
        .map(([word, count]) => ({ word, count }));
}

// Update Dashboard UI
function updateDashboard() {
    // Update metrics
    const positivePercent = document.getElementById('positivePercent');
    const neutralPercent = document.getElementById('neutralPercent');
    const negativePercent = document.getElementById('negativePercent');
    const npsScore = document.getElementById('npsScore');
    
    if (positivePercent) positivePercent.textContent = `${analysisData.sentiment.positive}%`;
    if (neutralPercent) neutralPercent.textContent = `${analysisData.sentiment.neutral}%`;
    if (negativePercent) negativePercent.textContent = `${analysisData.sentiment.negative}%`;
    if (npsScore) npsScore.textContent = analysisData.nps.score;

    // Create sentiment chart
    createSentimentChart();

    // Update keywords
    updateKeywordsList();
}

// Create sentiment pie chart
function createSentimentChart() {
    const canvas = document.getElementById('sentimentChart');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    
    // Destroy existing chart if it exists
    if (window.sentimentChartInstance) {
        window.sentimentChartInstance.destroy();
    }
    
    window.sentimentChartInstance = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: ['Positive', 'Neutral', 'Negative'],
            datasets: [{
                data: [
                    analysisData.sentiment.positive,
                    analysisData.sentiment.neutral,
                    analysisData.sentiment.negative
                ],
                backgroundColor: ['#1FB8CD', '#FFC185', '#B4413C'],
                borderWidth: 2,
                borderColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 20,
                        usePointStyle: true
                    }
                }
            }
        }
    });
}

// Update keywords list
function updateKeywordsList() {
    const keywordsList = document.getElementById('keywordsList');
    if (!keywordsList) return;
    
    keywordsList.innerHTML = '';

    analysisData.keywords.slice(0, 10).forEach(keyword => {
        const tag = document.createElement('div');
        tag.className = 'keyword-tag';
        tag.textContent = `${keyword.word} (${keyword.count})`;
        keywordsList.appendChild(tag);
    });
}

// Update Analytics UI
function updateAnalytics() {
    // Create NPS chart
    createNPSChart();
    
    // Update analysis summary
    updateAnalysisSummary();
    
    // Update responses table
    updateResponsesTable();
}

// Create NPS bar chart
function createNPSChart() {
    const canvas = document.getElementById('npsChart');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    
    // Destroy existing chart if it exists
    if (window.npsChartInstance) {
        window.npsChartInstance.destroy();
    }
    
    window.npsChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Promoters (9-10)', 'Passives (7-8)', 'Detractors (1-6)'],
            datasets: [{
                label: 'NPS Distribution (%)',
                data: [
                    analysisData.nps.promoters,
                    analysisData.nps.passives,
                    analysisData.nps.detractors
                ],
                backgroundColor: ['#1FB8CD', '#FFC185', '#B4413C'],
                borderWidth: 1,
                borderColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    ticks: {
                        callback: function(value) {
                            return value + '%';
                        }
                    }
                }
            }
        }
    });
}

// Update analysis summary
function updateAnalysisSummary() {
    const summary = document.getElementById('analysisSummary');
    if (!summary) return;
    
    let interpretation = '';
    if (analysisData.nps.score > 50) {
        interpretation = 'Excellent';
    } else if (analysisData.nps.score > 0) {
        interpretation = 'Good';
    } else {
        interpretation = 'Needs Improvement';
    }

    const topKeywords = analysisData.keywords.slice(0, 3).map(k => k.word).join(', ');

    summary.innerHTML = `
        <div style="margin-bottom: 16px;">
            <strong>Overall Sentiment:</strong> ${analysisData.sentiment.positive}% Positive, ${analysisData.sentiment.neutral}% Neutral, ${analysisData.sentiment.negative}% Negative
        </div>
        <div style="margin-bottom: 16px;">
            <strong>NPS Score:</strong> ${analysisData.nps.score} (${interpretation})
        </div>
        <div style="margin-bottom: 16px;">
            <strong>Total Responses:</strong> ${analysisData.totalResponses}
        </div>
        <div style="margin-bottom: 16px;">
            <strong>Top Keywords:</strong> ${topKeywords || 'None found'}
        </div>
        <div>
            <strong>Key Insight:</strong> ${generateInsight()}
        </div>
    `;
}

function generateInsight() {
    const { sentiment, nps } = analysisData;
    
    if (sentiment.positive > 60 && nps.score > 30) {
        return "The event received overwhelmingly positive feedback. Consider replicating successful elements in future events.";
    } else if (sentiment.negative > 40) {
        return "There are significant areas for improvement. Focus on addressing the main concerns highlighted in the feedback.";
    } else if (sentiment.neutral > 50) {
        return "The event received mixed reactions. Consider enhancing engagement and addressing specific pain points to improve satisfaction.";
    } else {
        return "The feedback shows balanced responses. Analyze individual comments to identify specific improvement opportunities.";
    }
}

// Update responses table
function updateResponsesTable() {
    const tableBody = document.getElementById('responsesTableBody');
    if (!tableBody) return;
    
    tableBody.innerHTML = '';

    analysisData.responses.forEach((response) => {
        const row = document.createElement('tr');
        
        const truncatedText = response.text.length > 100 
            ? response.text.substring(0, 100) + '...' 
            : response.text;

        row.innerHTML = `
            <td>${truncatedText}</td>
            <td>${response.sentimentScore.toFixed(2)}</td>
            <td><span class="sentiment-${response.classification}">${response.classification.charAt(0).toUpperCase() + response.classification.slice(1)}</span></td>
            <td><span class="nps-${response.npsCategory}">${response.npsCategory.charAt(0).toUpperCase() + response.npsCategory.slice(1)}</span></td>
        `;
        
        tableBody.appendChild(row);
    });
}

// Export functions
function exportSummary() {
    if (!analysisData.processed) {
        alert('No analysis data available. Please analyze feedback first.');
        return;
    }

    const summary = `AI-Powered College Event Analyzer - Summary Report
Generated: ${new Date().toLocaleDateString()}

OVERALL METRICS:
- Total Responses: ${analysisData.totalResponses}
- Positive Sentiment: ${analysisData.sentiment.positive}%
- Neutral Sentiment: ${analysisData.sentiment.neutral}%
- Negative Sentiment: ${analysisData.sentiment.negative}%
- NPS Score: ${analysisData.nps.score}

NPS BREAKDOWN:
- Promoters: ${analysisData.nps.promoters}%
- Passives: ${analysisData.nps.passives}%
- Detractors: ${analysisData.nps.detractors}%

TOP KEYWORDS:
${analysisData.keywords.slice(0, 10).map(k => `- ${k.word}: ${k.count} mentions`).join('\n')}

KEY INSIGHT:
${generateInsight()}
`;

    downloadFile(summary, 'event-analysis-summary.txt', 'text/plain');
}

function exportCSV() {
    if (!analysisData.processed) {
        alert('No analysis data available. Please analyze feedback first.');
        return;
    }

    const headers = ['Response', 'Sentiment Score', 'Classification', 'NPS Score', 'NPS Category'];
    const rows = analysisData.responses.map(r => [
        `"${r.text.replace(/"/g, '""')}"`,
        r.sentimentScore.toFixed(2),
        r.classification,
        r.npsScore,
        r.npsCategory
    ]);

    const csv = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
    downloadFile(csv, 'event-analysis-detailed.csv', 'text/csv');
}

function exportCharts() {
    if (!analysisData.processed) {
        alert('No analysis data available. Please analyze feedback first.');
        return;
    }

    const report = `Charts and Visualizations Export

SENTIMENT DISTRIBUTION:
- Positive: ${analysisData.sentiment.positive}%
- Neutral: ${analysisData.sentiment.neutral}%
- Negative: ${analysisData.sentiment.negative}%

NPS DISTRIBUTION:
- Promoters: ${analysisData.nps.promoters}%
- Passives: ${analysisData.nps.passives}%
- Detractors: ${analysisData.nps.detractors}%

This export contains the data used to generate the charts in the application.
Chart images would typically be generated using canvas-to-image conversion in a production environment.
`;

    downloadFile(report, 'event-analysis-charts.txt', 'text/plain');
}

function downloadFile(content, filename, contentType) {
    const blob = new Blob([content], { type: contentType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

// Global function to show sections (used by no-data message)
window.showSection = showSection;