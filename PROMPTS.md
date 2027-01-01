I want to build a full-stack calculator application using React with TypeScript for the frontend and Go for the backend. Start by setting up the project structure, keeping the frontend and backend in separate directories. Initialize both applications and make sure they can run independently. The frontend will communicate with the backend through a REST API. Keep the project structure simple and maintainable, and avoid introducing unnecessary dependencies or technologies. For now, focus only on project initialization and the basic application setup. Do not implement the calculator functionality yet.




Let's work on the Go backend now. Implement the calculator as a REST API service. It needs to support addition, subtraction, multiplication, division, exponentiation, square root, and percentage calculations. Expose appropriate endpoints for these operations, accept the required input parameters, and return calculation results in JSON format. Make sure input validation is handled properly and cover edge cases such as division by zero, invalid input values, negative square root inputs, and calculation results that cannot be represented as valid numbers. Keep the calculation logic separate from the HTTP handlers so it remains easy to maintain and test. Focus on the backend implementation for now; we will handle testing in the next step.




Now write unit tests for the Go application. Cover all seven operations, including normal calculations, invalid inputs, division by zero, and other relevant arithmetic edge cases. Make sure the tests verify both successful results and expected errors. Run the test suite, fix any issues you discover, and generate a backend test coverage report. Avoid changing working functionality unless a correction is necessary.




Now let's implement the frontend using React and TypeScript. Build an intuitive calculator interface where users can enter values, select an operation, and see the result. All seven operations must be available through the interface. The frontend must communicate with the Go backend through the REST API, and all calculations must be performed by the backend rather than locally in the frontend. Include input validation and appropriate error messages for invalid inputs and failed API requests. Make sure the interface is responsive and works on basic mobile screen sizes. Keep the UI components and API communication logic separate, and follow the existing project structure.




Now add unit tests for the React frontend. Cover input validation, API request handling, displaying calculation results, and handling errors returned by the backend. Make sure the tests verify that the correct requests are sent for each operation and that successful and unsuccessful responses are handled correctly. Run the test suite, fix any failing tests, and generate a frontend test coverage report.




Now review the complete application and verify that the frontend and backend work correctly together. Run both applications and test all seven calculator operations through the actual user interface. Check that requests reach the correct backend endpoints, calculation results are displayed correctly, and validation and API errors are handled properly. Run both frontend and backend test suites again, resolve any integration issues, and make sure coverage reports are available for both layers. Verify that the application meets all the requirements without adding unrelated functionality.




Now add Docker support so the frontend and backend can run together. Create the necessary Dockerfile configuration and any required setup to run the complete application in Docker. Make sure the frontend can communicate with the backend correctly in the containerized environment. Verify that both services start successfully and that all calculator operations remain functional when running through Docker.




Prepare the README.md file for the project. It should explain what the application does, which technologies are used, and how the project is structured. Include clear setup instructions and explain how to run the frontend and backend independently as well as how to start the complete application using Docker. Document all REST API endpoints with example requests and JSON responses. Also explain the design decisions and assumptions made during development, including the input interpretation used for percentage calculations. Include instructions for running the frontend and backend tests and generating their coverage reports. Also include the actual coverage results for both layers and state where the coverage report files are located in the repository. Make sure every instruction and example matches the actual implementation.




Perform a final review of the entire project before submission. Make sure the frontend, backend, REST API integration, unit tests, coverage reports, Docker configuration, and README are all complete and working. Check that the project contains the required source code, configuration files, and the generated backend and frontend coverage reports (make sure they are not excluded by .gitignore), and that the documented setup instructions work correctly.